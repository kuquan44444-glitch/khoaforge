import { isStill } from '../device.ts'

const last = new WeakMap<Element, number>()
// A wave that starts where the pointer enters a button.
export function ripple(e: PointerEvent) {
  const button = (e.target as Element).closest<HTMLElement>('button:not([data-play]),a.pill,.chip,.pop a,.tool,.ib')
  if (!button || isStill() || button.matches(':disabled') || button.contains(e.relatedTarget as Node | null)) return
  const now = performance.now()
  if (now - (last.get(button) ?? -Infinity) < 2000) return
  last.set(button, now)
  if (getComputedStyle(button).position === 'static') button.style.position = 'relative'
  const box = button.getBoundingClientRect()
  const x = e.clientX - box.left
  const y = e.clientY - box.top
  const size = Math.max(88, Math.hypot(Math.max(x, box.width - x), Math.max(y, box.height - y)) * 2.5)
  const wave = document.createElement('span')
  const ring = document.createElement('i')
  wave.className = 'wave'
  wave.setAttribute('aria-hidden', 'true')
  Object.assign(ring.style, { left: x - size / 2 + 'px', top: y - size / 2 + 'px', width: size + 'px', height: size + 'px' })
  wave.append(ring)
  button.append(wave)
  ring
    .animate(
      [
        { opacity: 0.38, transform: 'scale(0)' },
        { opacity: 0, transform: 'scale(1)' },
      ],
      { duration: Math.min(1500, 650 + size * 0.8), easing: 'cubic-bezier(.2,.6,.35,1)' },
    )
    .finished.finally(() => wave.remove())
}
