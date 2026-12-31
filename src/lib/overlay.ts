// Shared overlay guard: while a reel, modal or dialog is open, list previews
// behind it must not keep running. This module is intentionally tiny so
// shared chrome can hold the guard without importing the preview runtime.
let depth = 0
const listeners = new Set<(held: boolean) => void>()

export const overlayHeld = () => depth > 0

export function onOverlayChange(listener: (held: boolean) => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function holdOverlay() {
  depth++
  if (depth === 1) listeners.forEach((listener) => listener(true))
  let released = false
  return () => {
    if (released) return
    released = true
    depth = Math.max(0, depth - 1)
    if (depth === 0) listeners.forEach((listener) => listener(false))
  }
}
