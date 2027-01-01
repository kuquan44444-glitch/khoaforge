import type { DesignComponent } from '../components/design.tsx'
import { DESIGNS } from '../designs/index.ts'
import { isLite, motionQuery } from './device.ts'
import { onOverlayChange, overlayHeld } from './overlay.ts'
import { previewDocument, SANDBOX } from './document.ts'
import { fitPage, pictureExt, previewSize } from './preview-size.ts'
import { BASE } from './routes.ts'
import { onModeChange } from './themes.ts'
import { subscribeUserData, userData } from './user-data.ts'

// The live thumbnails on list pages: which designs are shown, and when. The mechanism is the
// Lucian one: a card is warmed (picture fetched, design chunk loaded) while it is still near the
// screen, in the direction of the scroll; it runs live once enough of it is actually visible,
// under a small cap; and it stops and hands its slot over as soon as it leaves.

// Where card pictures are served from. They ship in public/previews today; point
// NEXT_PUBLIC_PREVIEW_BASE at another host (for example a B2 bucket's public URL, no trailing
// slash) at build time to serve them from there instead, with no code change.
export const PREVIEW_BASE = (process.env.NEXT_PUBLIC_PREVIEW_BASE || `${BASE}/previews`).replace(/\/+$/, '')
export const previewPicture = (id: string, shade: string) => `${PREVIEW_BASE}/${id}-${shade}.${pictureExt(id)}`

type Show = (design: DesignComponent | null) => void
interface Entry {
  id: string
  show: Show
  live: boolean
  warmed: boolean
  strict: boolean
}
// Templates are the heavy lane: lite/iPhone keeps one live card there. Components and
// the rest of the site keep two, so readiness does not feel cut back; posters overscan
// separately either way. Desktop keeps a modest cap.
const liteCap = (strict: boolean) => (strict ? 1 : 2)
const maxLive = (strict = false) => (isLite() || matchMedia('(pointer: coarse)').matches ? liteCap(strict) : 8)
let overlayPaused = overlayHeld()
const stages = new Map<HTMLElement, Entry>()
const visible = new Map<HTMLElement, number>()
// Cards inside the near zone (see watch): warmed already, and first in line for a free live slot.
const nearby = new Set<HTMLElement>()
// The way the page is travelling: 1 down, -1 up. The near zone reaches further that way.
let direction = 1
let scheduleTimer: ReturnType<typeof setTimeout> | undefined
// How far a card still has to travel to reach the screen, ahead of the scroll only. A card behind
// the scroll, or already on it, is not "ahead" however close it is.
function aheadDistance(stage: HTMLElement) {
  const { top, bottom } = stage.getBoundingClientRect()
  if (bottom <= 0) return direction < 0 ? -bottom : Infinity
  if (top >= innerHeight) return direction > 0 ? top - innerHeight : Infinity
  return 0
}
function schedule() {
  clearTimeout(scheduleTimer)
  if (overlayPaused) return
  scheduleTimer = setTimeout(() => {
    // Run live once enough of the card is visible; a card already running keeps its slot while a
    // fair part of it is still on the screen.
    const ranked = [...visible.entries()].filter(([stage, ratio]) => ratio >= 0.35 || ratio * stage.offsetHeight >= innerHeight * 0.5 || (stages.get(stage)?.live && ratio >= 0.15)).sort((a, b) => b[1] - a[1])
    const cap = maxLive(ranked.some(([stage]) => stages.get(stage)?.strict))
    const keep = new Set(ranked.slice(0, cap).map(([stage]) => stage))
    // A slot nobody on the screen needs goes to the nearest card the scroll is heading for, so it
    // is already mounted when it arrives instead of flashing its placeholder. It never takes a
    // slot from a card that is visible enough to run.
    if (!lite && keep.size < cap) {
      const ahead = [...nearby]
        .filter((stage) => !keep.has(stage) && stages.has(stage) && aheadDistance(stage) <= innerHeight * 0.75)
        .sort((a, b) => aheadDistance(a) - aheadDistance(b))
      for (const stage of ahead) {
        if (keep.size >= cap) break
        keep.add(stage)
      }
    }
    for (const [stage, entry] of stages) {
      if (entry.live && !keep.has(stage)) { release(stage); if (entry.id in DESIGNS) entry.show(null) }
    }
    for (const stage of keep) if (!stages.get(stage)?.live) void enqueue(stage)
  }, 30)
}
// Warm a card in the near zone: fetch the picture the theme shows and load the design's chunk, so
// mounting later is instant. Nothing runs yet; that waits for the visible ratio and a free slot.
function warmPicture(stage: HTMLElement) {
  for (const picture of stage.querySelectorAll<HTMLImageElement>('.picture')) {
    // The other theme's picture is display:none and stays unloaded until the theme flips.
    if (!picture.clientWidth) continue
    picture.loading = 'eager'
    picture.fetchPriority = 'high'
    if (!picture.complete) void picture.decode?.().catch(() => null)
  }
}
function warm(stage: HTMLElement, force = false) {
  if (overlayPaused) return
  const entry = stages.get(stage)
  if (!entry || (entry.warmed && !force)) return
  entry.warmed = true
  warmPicture(stage)
  if (!lite) void DESIGNS[entry.id]?.().catch(() => null)
}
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
  const moved = top - (tops.get(target!) ?? top)
  speed = Math.abs(moved) / Math.max(8, now - lastScroll)
  tops.set(target!, top)
  lastScroll = now
  // Turn the near zone around when the scroll does, but not on every bounce of a rubber band.
  if (Math.abs(moved) > 2) direction = moved > 0 ? 1 : -1
  if (nearbyDirection !== direction && now - nearbyBuilt > 300) { watchNearby(); watchPosters() }
}

function distance(stage: HTMLElement) {
  const { top, bottom } = stage.getBoundingClientRect()
  return Math.max(0, top - innerHeight, -bottom)
}
async function enqueue(stage: HTMLElement) {
  if (overlayPaused) return
  const entry = stages.get(stage)!
  const load = DESIGNS[entry.id]
  // A failed request is tried again when the stage comes near the next time.
  const design = await load?.().catch(() => null)
  // Still wanted if it is visible enough, or still in the near zone ahead of the scroll.
  if (overlayPaused || (load && !design) || stages.get(stage) !== entry || !(visible.get(stage)! >= 0.15 || nearby.has(stage))) return
  pending.set(stage, () => (design ? entry.show(design) : frame(stage, entry.id)))
  if (pumping) return
  pumping = true
  requestAnimationFrame(pump)
}
// Draws as many designs of the screen as fit in half a frame, or one that is still to come.
// Drawing one takes most of a frame. So nothing is drawn while the page rushes past, and while it
// glides, drawing gets an eighth of the time. A slow device then draws less often, but still scrolls.
function pump() {
  if (overlayPaused) {
    pending.clear()
    pumping = false
    return
  }
  const start = performance.now()
  const still = start - lastScroll > 140
  if (!still && (speed > 2.2 || start - lastMount < cost * 8)) return void requestAnimationFrame(pump)
  // On-screen cards first, then the nearest one ahead of the scroll. An off-screen card only
  // mounts into a slot nobody visible is using, so early mounting never evicts what is showing.
  const live = [...stages.values()].filter((entry) => entry.live).length
  const queue = [...pending.keys()]
    .map((stage) => ({ stage, gap: distance(stage) }))
    .filter(({ stage, gap }) => gap === 0 || (!lite && gap <= innerHeight * 0.75 && live < maxLive(stages.get(stage)?.strict)))
    .sort((a, b) => a.gap - b.gap || (visible.get(b.stage) ?? 0) - (visible.get(a.stage) ?? 0))
  if (!queue.length) return void (pumping = false)
  for (const { stage, gap } of queue) {
    // A card mounted earlier in this same pass may have taken the last slot.
    if (gap && [...stages.values()].filter((entry) => entry.live).length >= maxLive(stages.get(stage)?.strict)) break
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
  if (overlayPaused) return
  const draw = pending.get(stage)!
  pending.delete(stage)
  const others = [...stages].filter(([s, { live }]) => live && s !== stage).map(([s]) => s)
  if (others.length >= maxLive(stages.get(stage)?.strict)) {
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
  // Only the frame goes. The placeholder (and any picture) belongs to React and stays under it, so
  // stopping never leaves a white box behind.
  if (!(entry.id in DESIGNS)) stage.querySelector(':scope > .mini')?.remove()
}

// Overlay guard: opening the reel/search/modal/dialog unmounts every live
// list design (and therefore its ghost demo) instead of leaving it running
// behind the overlay. Closing resumes through the normal viewport scheduler,
// so only the cards still in view take the live slots again.
function pauseForOverlay() {
  clearTimeout(scheduleTimer)
  pending.clear()
  pumping = false
  for (const [stage, entry] of stages) {
    if (!entry.live) continue
    release(stage)
    if (entry.id in DESIGNS) entry.show(null)
  }
}
export const livePreviewCount = () => [...stages.values()].filter((entry) => entry.live).length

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
  stage.querySelector(':scope > .mini')?.remove()
  stage.append(frame)
}

let near: IntersectionObserver
let nearbyObserver: IntersectionObserver
let posterObserver: IntersectionObserver
let nearbyDirection = 1
let nearbyBuilt = 0
let scale: ResizeObserver
let lite = false
// The near zone: a screen and a half ahead of the scroll, half a screen behind it, and half a
// screen to either side for shelves that scroll sideways. Cards entering it are warmed; cards
// leaving it lose any early mount they were queued for.
function watchNearby() {
  nearbyObserver?.disconnect()
  nearbyDirection = direction
  nearbyBuilt = performance.now()
  const ahead = Math.round(innerHeight * (lite ? 0.35 : 1.5))
  const behind = Math.round(innerHeight * (lite ? 0.25 : 0.5))
  const rootMargin = direction > 0 ? `${behind}px 50% ${ahead}px 50%` : `${ahead}px 50% ${behind}px 50%`
  nearbyObserver = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        const stage = target as HTMLElement
        if (isIntersecting) {
          nearby.add(stage)
          warm(stage)
        } else {
          nearby.delete(stage)
          if (!stages.get(stage)?.live) pending.delete(stage)
        }
      }
      schedule()
    },
    { rootMargin },
  )
  for (const stage of stages.keys()) nearbyObserver.observe(stage)
}
// Poster overscan is deliberately wider than the live near zone: bitmaps for the next
// few cards load and decode ahead of the scroll, and cards just passed keep theirs.
function watchPosters() {
  posterObserver?.disconnect()
  const ahead = Math.round(innerHeight * 4)
  const behind = Math.round(innerHeight * 0.9)
  const rootMargin = direction > 0 ? `${behind}px 50% ${ahead}px 50%` : `${ahead}px 50% ${behind}px 50%`
  posterObserver = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) if (isIntersecting) warmPicture(target as HTMLElement)
    },
    { rootMargin },
  )
  for (const stage of stages.keys()) posterObserver.observe(stage)
}
function watch() {
  near?.disconnect()
  lite = isLite()
  near = new IntersectionObserver(
    (entries) => {
      for (const { target, intersectionRatio } of entries) {
        const stage = target as HTMLElement
        visible.set(stage, intersectionRatio)
        if (!intersectionRatio) {
          // Fully gone: stop now and free the slot for the card arriving, rather than at the next
          // schedule. A queued early mount ahead of the scroll is not this card's to cancel.
          if (!nearby.has(stage)) pending.delete(stage)
          const entry = stages.get(stage)
          if (entry?.live && !nearby.has(stage)) {
            release(stage)
            if (entry.id in DESIGNS) entry.show(null)
          }
        }
      }
      schedule()
    },
    { threshold: [0, 0.15, 0.4, 0.7, 1] },
  )
  for (const stage of stages.keys()) near.observe(stage)
  watchNearby()
  watchPosters()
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
  onOverlayChange((held) => {
    overlayPaused = held
    // Let the overlay finish its own mount/layout first; the microtask still
    // runs before the next paint in practice and avoids flushSync-in-effect.
    queueMicrotask(() => {
      if (overlayPaused) pauseForOverlay()
      else {
        nearby.forEach((stage) => warm(stage))
        schedule()
      }
    })
  })
  motionQuery?.addEventListener('change', watch)
  addEventListener('scroll', (e) => { onScroll(e); schedule() }, { passive: true, capture: true })
  // Frames only know light and dark, so a palette change within one mode costs nothing. The other
  // theme's pictures near the screen load eagerly now, before the scroll reaches them.
  onModeChange(() => {
    if (overlayPaused) return
    stages.forEach(({ id, live }, stage) => live && !(id in DESIGNS) && enqueue(stage))
    nearby.forEach((stage) => warm(stage, true))
  })
  subscribeUserData(() => lite !== isLite() && watch())
}
// Shows the design with this ID inside an element while it is near the viewport.
export function observeStage(stage: HTMLElement, id: string, show: Show) {
  if (!started) start()
  stages.set(stage, { id, show, live: false, warmed: false, strict: location.pathname.includes('/templates') })
  near.observe(stage)
  nearbyObserver.observe(stage)
  posterObserver.observe(stage)
  return () => {
    release(stage)
    stages.delete(stage)
    visible.delete(stage)
    nearby.delete(stage)
    pending.delete(stage)
    near.unobserve(stage)
    nearbyObserver.unobserve(stage)
    posterObserver.unobserve(stage)
  }
}
