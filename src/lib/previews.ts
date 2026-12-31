import type { DesignComponent } from '../components/design.tsx'
import { DESIGNS } from '../designs/index.ts'
import { isLite } from './device.ts'
import { previewDocument, SANDBOX } from './document.ts'
import { fitPage, previewSize } from './preview-size.ts'
import { onModeChange } from './themes.ts'
import { subscribeUserData, userData } from './user-data.ts'

// The live thumbnails on list pages: which designs are shown, and when. A design loads as it comes
// near the viewport. Those on the screen are drawn at once, the others when scrolling pauses.
type Show = (design: DesignComponent | null) => void
interface Entry {
  id: string
  show: Show
  live: boolean
}
// Phones (iPhone Safari included, which is not 'lite') get two live cards at a time; a third
// tap returns the farthest one to its picture. Desktop keeps a modest cap too.
const maxLive = () => (isLite() || matchMedia('(pointer: coarse)').matches ? 2 : 8)
const stages = new Map<HTMLElement, Entry>()
const visible = new Set<HTMLElement>()
const pending = new Map<HTMLElement, () => void>()
let pumping = false
let lastScroll = 0
// How fast the page or a list in it moves, in pixels per millisecond.
let speed = 0
let lastMount = 0
// What drawing one design takes on this device, in milliseconds.
let cost = 10
const tops = new WeakMap<EventTarget, number>()
function onScroll({ target }: Event) {
  const now = performance.now()
  const top = target instanceof Element ? target.scrollTop : scrollY
  speed = Math.abs(top - (tops.get(target!) ?? top)) / Math.max(8, now - lastScroll)
  tops.set(target!, top)
  lastScroll = now
}

function distance(stage: HTMLElement) {
  const { top, bottom } = stage.getBoundingClientRect()
  return Math.max(0, top - innerHeight, -bottom)
}
async function enqueue(stage: HTMLElement) {
  const entry = stages.get(stage)!
  const load = DESIGNS[entry.id]
  // A failed request is tried again when the stage comes near the next time.
  const design = await load?.().catch(() => null)
  if ((load && !design) || stages.get(stage) !== entry || !visible.has(stage)) return
  pending.set(stage, () => (design ? entry.show(design) : frame(stage, entry.id)))
  if (pumping) return
  pumping = true
  requestAnimationFrame(pump)
}
// Draws as many designs of the screen as fit in half a frame, or one that is still to come.
// Drawing one takes most of a frame. So nothing is drawn while the page rushes past, and while it
// glides, drawing gets an eighth of the time. A slow device then draws less often, but still scrolls.
function pump() {
  const start = performance.now()
  const still = start - lastScroll > 140
  if (!still && (speed > 0.9 || start - lastMount < cost * 8)) return void requestAnimationFrame(pump)
  const queue = [...pending.keys()].map((stage) => ({ stage, gap: distance(stage) })).sort((a, b) => a.gap - b.gap)
  for (const { stage, gap } of queue) {
    if (gap && !still) break
    const before = performance.now()
    mount(stage)
    lastMount = performance.now()
    cost = Math.min(60, cost * 0.8 + (lastMount - before) * 0.2)
    if (gap || !still || performance.now() - start > 8) break
  }
  pumping = pending.size > 0
  if (pumping) requestAnimationFrame(pump)
}
function mount(stage: HTMLElement) {
  const draw = pending.get(stage)!
  pending.delete(stage)
  const others = [...stages].filter(([s, { live }]) => live && s !== stage).map(([s]) => s)
  if (others.length >= maxLive()) {
    const far = others.reduce((a, b) => (distance(b) > distance(a) ? b : a))
    const { id, show } = stages.get(far)!
    release(far)
    if (id in DESIGNS) show(null)
  }
  stages.get(stage)!.live = true
  draw()
  scale.unobserve(stage)
  scale.observe(stage)
}
function release(stage: HTMLElement) {
  const entry = stages.get(stage)!
  entry.live = false
  scale.unobserve(stage)
  if (!(entry.id in DESIGNS)) stage.replaceChildren()
}

// A design made in this browser can hold anyone's code, so it stays in a sandboxed frame.
// Without its own scrollbar, a card preview passes wheel and touch scrolling to the page.
// Several animated cards at once would slow down scrolling, so each one plays its opening,
// rests, and moves again while the pointer is on it or for a while after a touch.
const resting = () => `<style>html{overflow:hidden}html.rest *,html.rest *:before,html.rest *:after{animation-play-state:paused!important}</style>
<script>{
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const REST=${isLite() ? 900 : 2500}
const native=requestAnimationFrame.bind(window),held=[]
let resting=false,timer
window.requestAnimationFrame=f=>resting?held.push(f):native(f)
const every=setInterval.bind(window)
window.setInterval=(f,ms,...a)=>every(()=>resting||f(...a),ms)
const rest=()=>{resting=true;document.documentElement.classList.add('rest')}
const wake=ms=>{
  clearTimeout(timer)
  if(reduced.matches||${userData().prefs.reduce})return rest()
  if(resting){
    resting=false
    document.documentElement.classList.remove('rest')
    held.splice(0).forEach(f=>native(f))
  }
  if(ms)timer=setTimeout(rest,ms)
}
document.addEventListener('pointermove',e=>wake(e.pointerType==='touch'?6000:0))
document.addEventListener('pointerdown',e=>wake(e.pointerType==='touch'?6000:0))
document.documentElement.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch')wake(300)})
reduced.onchange=()=>wake(REST)
// Paint one static frame for canvas previews before pausing their loops.
native(()=>wake(REST))
}</script>`

function frame(stage: HTMLElement, id: string) {
  const item = userData().items.find((v) => v.id === id)
  if (!item) return
  const frame = document.createElement('iframe')
  frame.setAttribute('sandbox', SANDBOX)
  frame.referrerPolicy = 'no-referrer'
  frame.title = item.name
  frame.className = 'mini'
  // Pointer users can try the component here. Keyboard users get it on the detail page.
  frame.tabIndex = -1
  const [width, height] = previewSize(item, item.template)
  frame.dataset.width = String(width)
  frame.dataset.height = String(height)
  frame.srcdoc = previewDocument(item, undefined, resting())
  stage.replaceChildren(frame)
}

let near: IntersectionObserver
let scale: ResizeObserver
let lite = false
function watch() {
  near?.disconnect()
  lite = isLite()
  near = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        const stage = target as HTMLElement
        if (isIntersecting) {
          visible.add(stage)
          if (!stages.get(stage)?.live) void enqueue(stage)
        } else {
          visible.delete(stage)
          pending.delete(stage)
        }
      }
    },
    { rootMargin: lite ? '160px' : '1300px' },
  )
  for (const stage of stages.keys()) near.observe(stage)
}
let started = false
function start() {
  started = true
  scale = new ResizeObserver((entries) => {
    for (const { target } of entries) {
      const page = target.querySelector<HTMLElement>('.mini')
      if (page) fitPage(page)
    }
  })
  watch()
  addEventListener('scroll', onScroll, { passive: true, capture: true })
  // Frames only know light and dark, so a palette change within one mode costs nothing.
  onModeChange(() => stages.forEach(({ id, live }, stage) => live && !(id in DESIGNS) && enqueue(stage)))
  subscribeUserData(() => lite !== isLite() && watch())
}
// Shows the design with this ID inside an element while it is near the viewport.
export function observeStage(stage: HTMLElement, id: string, show: Show) {
  if (!started) start()
  stages.set(stage, { id, show, live: false })
  near.observe(stage)
  return () => {
    release(stage)
    stages.delete(stage)
    visible.delete(stage)
    pending.delete(stage)
    near.unobserve(stage)
  }
}
