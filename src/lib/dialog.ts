import { holdOverlay } from './overlay.ts'
import { settleScroll } from './scroll.ts'

const holds = new WeakMap<HTMLDialogElement, () => void>()

export function openDialog(dialog: HTMLDialogElement, label?: string) {
  if (label) dialog.setAttribute('aria-label', label)
  const root = document.documentElement
  // Measure before locking scroll. Short pages and overlay scrollbars need no gutter.
  root.toggleAttribute('data-lock-gutter', innerWidth > root.clientWidth)
  if (!dialog.open) {
    // Pause list previews/ghost demos behind every modal/dialog. The hold is
    // released by the dialog's own close event, including Esc/backdrop/React
    // cleanup paths that call dialog.close().
    const release = holdOverlay()
    holds.set(dialog, release)
    dialog.addEventListener(
      'close',
      () => {
        holds.delete(dialog)
        release()
      },
      { once: true },
    )
    try {
      dialog.showModal()
    } catch (error) {
      holds.delete(dialog)
      release()
      throw error
    }
  }
  settleScroll()
}
// A click on the backdrop reaches the dialog itself, but outside its box.
export function isOutside(dialog: HTMLDialogElement, event: { target: EventTarget | null; clientX: number; clientY: number }) {
  if (event.target !== dialog) return false
  const { left, right, top, bottom } = dialog.getBoundingClientRect()
  return event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom
}
