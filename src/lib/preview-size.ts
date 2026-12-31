const isLite = () => typeof document !== 'undefined' && (document.documentElement.classList.contains('lite') || (matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) <= 430))
import type { LibraryRecord } from './types.ts'

const TALL = new Set(['Pricing', 'Sign Up', 'CTA', 'Textarea', 'Tables', 'Dashboards', 'Sign In', 'Checkbox', 'Radio', 'Sidebar', 'Hero'])
// The size of the page that a card shows, scaled down where the card is smaller.
export function previewSize({ id, category }: Pick<LibraryRecord, 'id' | 'category'>, template = false): [width: number, height: number] {
  if (template) return [1060, 700]
  return TALL.has(category) || id === 'product-card' ? [510, 380] : [400, 275]
}
// A design whose picture is drawn by hand as vector art, not photographed.
export const pictureExt = (id: string) => (id === 'holiday-calendar' || id === 'soft-ui-wallet' ? 'svg' : 'webp')
// Lays a page out at that size and scales it to the element around it, like its picture.
export function fitPage(page: HTMLElement) {
  const { clientWidth: width, clientHeight: height } = page.parentElement!
  if (!width) return
  const factor = Math.min(width / Number(page.dataset.width), height / Number(page.dataset.height))
  Object.assign(page.style, { width: width / factor + 'px', height: height / factor + 'px', transform: `scale(${factor})` })
  const lite = isLite() || width < 640
  page.dataset.budgetFps = lite ? '30' : '60'
  page.dataset.budgetDpr = lite ? '1' : String(Math.min(2, devicePixelRatio || 1))
  page.dataset.visualWidth = String(Math.round(width))
}
