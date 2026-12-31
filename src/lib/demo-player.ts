/* Lucian UX/UI Prompt gallery demo player — MIT, Copyright (c) 2026 Seokwoooo.
   Adapted from src/gallery/gallery.js (runStep/ghost/glideTo/fire/hoverTo/holdScroll):
   a ghost cursor glides to each step's target, taps/drags/types, then rests.
   Steps and hues are the original @demo/@meta data (src/data/lucian-demo.json). */
import demoData from '../data/lucian-demo.json'

type Step = unknown[]
interface Entry { demo: Step[]; hue?: string | null; hue2?: string | null }
const DATA = demoData as Record<string, Entry>
export const demoOf = (id: string) => DATA[id]
export const hueVars = (id: string) => {
  const e = DATA[id]
  return e?.hue ? ({ '--h': e.hue, '--h2': e.hue2 || e.hue } as React.CSSProperties) : undefined
}

const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function playDemo(host: HTMLElement, id: string): () => void {
  const entry = DATA[id]
  if (!entry?.demo.length || reduce()) return () => {}
  const steps = entry.demo
  let gen = 0
  let i = 0
  const timers: ReturnType<typeof setTimeout>[] = []
  let raf = 0
  let userUntil = 0
  const ghost = document.createElement('div')
  ghost.className = 'g-ghost'
  ghost.setAttribute('aria-hidden', 'true')
  host.appendChild(ghost)
  let gpos = false
  let restT: ReturnType<typeof setTimeout> | undefined

  const root = () =>
    host.querySelector('.mini')?.shadowRoot?.querySelector<HTMLElement>('.ux') ??
    host.querySelector('.mini')?.shadowRoot?.querySelector<HTMLElement>('kf-body') ??
    null
  const later = (g: number, ms: number, fn: () => void) => {
    timers.push(setTimeout(() => g === gen && fn(), ms))
  }
  const target = (sel: string, n = 0) => {
    const r = root()
    if (!r) return null
    if (sel === ':root') return r
    let list: NodeListOf<HTMLElement>
    try { list = r.querySelectorAll<HTMLElement>(sel) } catch { return null }
    const el = list[n < 0 ? list.length + n : n]
    if (!el) return null
    const b = el.getBoundingClientRect()
    return b.width || b.height ? el : null
  }
  const pointIn = (el: HTMLElement, fx = 0.5, fy = 0.5) => {
    const r = el.getBoundingClientRect()
    return { x: r.left + r.width * fx, y: r.top + r.height * fy }
  }
  // Original holdScroll: a demo click must never move the page or the reel.
  const holdScroll = (fn: () => void) => {
    const wx = scrollX, wy = scrollY
    const reel = document.querySelector<HTMLElement>('.g-reel')
    const rt = reel?.scrollTop ?? 0
    try { fn() } finally {
      if (scrollX !== wx || scrollY !== wy) scrollTo(wx, wy)
      if (reel && reel.scrollTop !== rt) reel.scrollTop = rt
    }
  }
  const fire = (el: HTMLElement, type: string, x: number, y: number, extra: Record<string, unknown> = {}) => {
    const init: PointerEventInit = {
      bubbles: true, cancelable: true, composed: true, view: window,
      clientX: x, clientY: y, screenX: x, screenY: y, button: 0, detail: 1,
      pointerId: 9871, pointerType: 'mouse', isPrimary: true, width: 1, height: 1, ...extra,
    }
    const ev = type.startsWith('pointer') ? new PointerEvent(type, init) : new MouseEvent(type, init)
    try { if (type === 'click') holdScroll(() => el.dispatchEvent(ev)); else el.dispatchEvent(ev) } catch { /* design's own handler */ }
  }
  const setCur = (el: HTMLElement | null) => {
    const c = el ? getComputedStyle(el).cursor : 'auto'
    ghost.dataset.cur = c === 'pointer' ? 'hand' : c === 'text' ? 'text' : 'arrow'
  }
  const ghostTo = (mode: string, x?: number, y?: number, ms = 420) => {
    clearTimeout(restT)
    if (mode === 'off') { ghost.classList.remove('is-on', 'is-down'); gpos = false; return }
    if (mode === 'rest') { restT = setTimeout(() => ghost.classList.remove('is-on', 'is-down'), 420); return }
    if (x != null && y != null) {
      gpos = true
      const hr = host.getBoundingClientRect()
      ghost.style.transitionDuration = `${ms}ms,300ms,160ms`
      ghost.style.setProperty('--gx', `${(x - hr.left).toFixed(1)}px`)
      ghost.style.setProperty('--gy', `${(y - hr.top).toFixed(1)}px`)
    }
    if (mode === 'on') ghost.classList.add('is-on')
    if (mode === 'down') { ghost.classList.add('is-on', 'is-down'); ghost.classList.remove('is-tap'); void ghost.offsetWidth; ghost.classList.add('is-tap') }
    if (mode === 'up') ghost.classList.remove('is-down')
  }
  const glideTo = (g: number, p: { x: number; y: number }, ms: number, then: () => void) => {
    if (!gpos) { const hr = host.getBoundingClientRect(); ghostTo('', hr.left + hr.width * 0.78, hr.top + hr.height * 1.05, 0) }
    requestAnimationFrame(() => { if (g === gen) { ghostTo('on', p.x, p.y, ms); later(g, ms, then) } })
  }
  const setValue = (el: HTMLInputElement, v: string) => {
    const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
    const d = Object.getOwnPropertyDescriptor(proto, 'value')
    if (d?.set) d.set.call(el, v); else el.value = v
    el.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true }))
  }
  const txt = (v: unknown) => (v && typeof v === 'object' ? ((v as Record<string, string>).en || (v as Record<string, string>).ko || '') : String(v ?? ''))

  function runStep(g: number) {
    if (g !== gen || !host.isConnected) return
    if (performance.now() < userUntil) { later(g, 600, () => runStep(g)); return }
    if (i >= steps.length) { i = 0; later(g, 900, () => runStep(g)); return }
    const st = steps[i++]
    const op = st[0] as string
    const next = (ms = 0) => later(g, ms, () => runStep(g))
    if (op === 'wait') return next(Number(st[1]) || 0)
    if (op === 'leave' || op === 'reset') { ghostTo('off'); return next(Number(st[1]) || 200) }
    if (op === 'js') return next(Number(st[2]) || 0) // sandbox: never eval demo code
    const el = target(String(st[1]), Number(st[2]) || 0)
    if (!el) return next(60)
    if (op === 'tap' || op === 'hold' || op === 'hover') {
      const o = (st[op === 'hold' ? 4 : 3] || {}) as Record<string, number>
      const p = pointIn(el, o.fx, o.fy)
      return glideTo(g, p, o.glide ?? 440, () => {
        if (!el.isConnected) return next(60)
        const q = pointIn(el, o.fx, o.fy)
        setCur(el)
        fire(el, 'pointerover', q.x, q.y); fire(el, 'pointermove', q.x, q.y, { button: -1 })
        if (op === 'hover') return next(o.after ?? 300)
        ghostTo('down', q.x, q.y, 0)
        fire(el, 'pointerdown', q.x, q.y, { buttons: 1 }); fire(el, 'mousedown', q.x, q.y, { buttons: 1 })
        later(g, op === 'hold' ? Number(st[3]) || 600 : 110, () => {
          fire(el, 'pointerup', q.x, q.y); fire(el, 'mouseup', q.x, q.y); fire(el, 'click', q.x, q.y)
          ghostTo('up'); ghostTo('rest'); next(o.after ?? 160)
        })
      })
    }
    if (op === 'glide' || op === 'drag') {
      const a = (st[3] || [0.5, 0.5]) as number[], b = (st[4] || [0.5, 0.5]) as number[]
      const dur = Number(st[5]) || 900
      const oo = (st[6] || {}) as Record<string, unknown>
      const fr = (oo.frame ? target(String(oo.frame)) : null) || el
      const p0 = pointIn(fr, a[0], a[1])
      return glideTo(g, p0, 440, () => {
        if (!el.isConnected) return next(60)
        const r = fr.getBoundingClientRect()
        const at = (k: number) => ({ x: r.left + r.width * (a[0] + (b[0] - a[0]) * k), y: r.top + r.height * (a[1] + (b[1] - a[1]) * k) })
        const s0 = at(0)
        setCur(el); fire(el, 'pointermove', s0.x, s0.y, { button: -1 })
        if (op === 'drag') { ghostTo('down', s0.x, s0.y, 0); fire(el, 'pointerdown', s0.x, s0.y, { buttons: 1 }) }
        const t0 = performance.now()
        const tick = (now: number) => {
          if (g !== gen) return
          const k = Math.min(1, (now - t0) / dur)
          const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2
          const q = at(e)
          ghostTo('', q.x, q.y, 0)
          fire(el, 'pointermove', q.x, q.y, { button: -1, buttons: op === 'drag' ? 1 : 0 })
          if (k < 1) { raf = requestAnimationFrame(tick); return }
          if (op === 'drag') { fire(el, 'pointerup', q.x, q.y); ghostTo('up'); ghostTo('rest') }
          next(Number(oo.after) || 200)
        }
        raf = requestAnimationFrame(tick)
      })
    }
    if (op === 'scroll') {
      const from = el.scrollTop, max = el.scrollHeight - el.clientHeight
      const to = st[3] === 'end' ? max : st[3] === 'top' ? 0 : Math.max(0, Math.min(max, from + Number(st[3])))
      const sd = Number(st[4]) || 900, pr = el.getBoundingClientRect(), up = to >= from
      const g0 = { x: pr.left + pr.width * 0.62, y: pr.top + pr.height * (up ? 0.72 : 0.3) }
      return glideTo(g, g0, 420, () => {
        ghostTo('down', g0.x, g0.y, 0)
        const s0 = performance.now()
        const tk = (now: number) => {
          if (g !== gen) return
          const k = Math.min(1, (now - s0) / sd), e = 1 - Math.pow(1 - k, 3)
          el.scrollTop = from + (to - from) * e
          ghostTo('', g0.x, g0.y + (up ? -1 : 1) * pr.height * 0.4 * e, 0)
          if (k < 1) { raf = requestAnimationFrame(tk); return }
          ghostTo('up'); ghostTo('rest'); next(200)
        }
        raf = requestAnimationFrame(tk)
      })
    }
    if (op === 'type' || op === 'erase' || op === 'set') {
      const input = el as HTMLInputElement
      if (op === 'set') { setValue(input, txt(st[3])); return next(Number(st[4]) || 120) }
      const s = txt(st[3]), per = Number(st[4]) || (op === 'type' ? 85 : 45)
      let k = 0
      const one = () => {
        if (!el.isConnected) return next(60)
        if (op === 'type') {
          if (k >= s.length) return next(per + 120)
          setValue(input, input.value + s.charAt(k++))
        } else {
          if (!input.value || k >= (st[3] === 'all' || st[3] == null ? Infinity : Number(st[3]))) return next(160)
          setValue(input, input.value.slice(0, -1)); k++
        }
        later(g, per, one)
      }
      return one()
    }
    if (op === 'key') {
      const times = Number(st[4]) || 1, gap = Number(st[5]) || 260
      let n = 0
      const press = () => {
        const init = { key: String(st[3]), bubbles: true, cancelable: true, composed: true }
        el.dispatchEvent(new KeyboardEvent('keydown', init)); el.dispatchEvent(new KeyboardEvent('keyup', init))
        if (++n < times) later(g, gap, press); else next(gap)
      }
      return press()
    }
    next(0)
  }

  // User takeover (original bindTakeover): real touch pauses the demo, it resumes after idle.
  const takeover = (e: Event) => { if (e.isTrusted) { userUntil = performance.now() + 2600; ghostTo('off') } }
  host.addEventListener('pointerdown', takeover, true)
  const start = () => { const g = ++gen; i = 0; later(g, 500, () => runStep(g)) }
  // Wait for the design to mount inside the shadow root.
  const waitMount = setInterval(() => { if (root()) { clearInterval(waitMount); start() } }, 200)
  timers.push(waitMount as unknown as ReturnType<typeof setTimeout>)
  return () => {
    gen++
    timers.forEach(clearTimeout)
    clearInterval(waitMount)
    cancelAnimationFrame(raf)
    host.removeEventListener('pointerdown', takeover, true)
    ghost.remove()
  }
}
