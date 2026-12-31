import { userData } from './user-data.ts'

const client = typeof window !== 'undefined'
export const media = (query: string) => (client ? matchMedia(query) : null)

// In-app browsers (Facebook, Zalo, Instagram…) run every preview iframe on one thread, and
// low-end phones have little to spare. Lite mode keeps few previews and rests them early.
export const IN_APP =
  client && /FBAN|FBAV|FB_IAB|Instagram|Zalo|MicroMessenger|TikTok|musical_ly|Line\/|; wv\)/i.test(navigator.userAgent)
const memory = client ? (navigator as { deviceMemory?: number }).deviceMemory : undefined
const coarse = !!media('(pointer:coarse)')?.matches
// Safari on iOS does not expose deviceMemory, and a 6-core iPhone can still be
// killed by WebKit jetsam under a gallery of live previews. Treat iPhone-size
// iOS devices as lite in auto mode; the visitor can still switch lite off.
const ios =
  client &&
  (/iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))
const shortSide = client ? Math.min(screen.width, screen.height) : Infinity
export const IOS_PHONE = ios && coarse && shortSide <= 430
const WEAK = coarse && (IOS_PHONE || (memory !== undefined && memory <= 4) || navigator.hardwareConcurrency <= 4)
const saveData = () =>
  client && !!(navigator as { connection?: { saveData?: boolean } }).connection?.saveData
export const motionQuery = media('(prefers-reduced-motion:reduce)')

export function isLite() {
  const { lite } = userData().prefs
  return lite === 'auto' ? IN_APP || WEAK || saveData() || !!motionQuery?.matches : lite === 'on'
}
export const isStill = () => !!motionQuery?.matches || userData().prefs.reduce

// Runs something that can wait, some time after the page has loaded everything it shows.
export function whenIdle(run: () => void, delay = 2500) {
  let timer: ReturnType<typeof setTimeout>
  const wait = () => (timer = setTimeout(run, delay))
  if (document.readyState === 'complete') wait()
  else addEventListener('load', wait, { once: true })
  return () => {
    removeEventListener('load', wait)
    clearTimeout(timer)
  }
}
