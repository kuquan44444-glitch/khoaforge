// Takes the pictures that cards show until someone points at them: public/previews/<id>-dark.webp and
// <id>-light.webp. Drawing 12 designs for the first time keeps a graphics card busy for a second or
// more, and pictures cost next to nothing. Run it after a change in src/data; a test finds pictures
// that are out of date. Uses Playwright's Chromium (npx playwright install chromium), or CHANNEL=chrome.
//   npm run pictures [-- --all | id id]     Takes only new and changed ones, or all, or these.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { baseCss, designObject, DESIGNS, type Converted } from './build-designs.ts'
import { pictureExt } from '../src/lib/preview-size.ts'

const ROOT = fileURLToPath(new URL('../', import.meta.url))
const OUT = join(ROOT, 'public/previews')
const LIST = join(ROOT, 'src/data/previews.json')
const MODES = ['dark', 'light'] as const
// Twice the size of a card on a wide screen, in its shape. See .stage in globals.css.
const WIDTH = 640
const SHAPE = 1.44
const LANES = 6

// The same as fitPage in src/lib/preview-size.ts does in a card.
const pageWidth = ([width, height]: Converted['size']) => Math.max(width, Math.round(height * SHAPE))

export const pictureNames = (id: string) => MODES.map((mode) => `${id}-${mode}.${pictureExt(id)}`)
// Changes whenever the design may look different.
export const fingerprint = (v: Converted) => createHash('sha256').update(baseCss()).update(designObject(v)).digest('hex').slice(0, 12)

const html = (v: Converted) => {
  const width = pageWidth(v.size)
  const height = Math.round(width / SHAPE)
  return `<!doctype html><html lang="vi"><meta charset="utf-8"><link rel="stylesheet" href="/src/fonts/be-vietnam-pro.css">
<style>html, body { margin: 0; background: none; } div { position: relative; width: ${width}px; height: ${height}px; overflow: hidden; }</style>
${MODES.map((mode) => `<div id="${mode}"></div>`).join('')}
<script type="module">
import { openPage } from '/src/lib/design-page.ts'
await Promise.all([400, 500, 600, 700].flatMap((weight) => ['a', 'ệ'].map((text) => document.fonts.load(weight + " 16px 'Be Vietnam Pro'", text))))
const design = ${designObject(v).replace(/<\/script/gi, '<\\/script')}
for (const mode of ${JSON.stringify(MODES)}) openPage(document.getElementById(mode), design, { card: true, still: false, mode })
document.documentElement.dataset.ready = ''
</script></html>`
}

async function main(args: string[]) {
  const { chromium } = await import('playwright')
  const old: Record<string, string> = existsSync(LIST) ? JSON.parse(readFileSync(LIST, 'utf8')) : {}
  const only = args.filter((arg) => !arg.startsWith('--'))
  const missing = (v: Converted) => old[v.id] !== fingerprint(v) || pictureNames(v.id).some((name) => !existsSync(join(OUT, name)))
  const todo = DESIGNS.filter((v) => pictureExt(v.id) === 'webp' && (only.length ? only.includes(v.id) : args.includes('--all') || missing(v)))
  mkdirSync(OUT, { recursive: true })
  const names = new Set(DESIGNS.flatMap(({ id }) => pictureNames(id)))
  for (const name of readdirSync(OUT)) if (!names.has(name)) rmSync(join(OUT, name))

  const taken = new Map<string, string>()
  const failures: string[] = []
  const browser = await chromium.launch({ channel: process.env.CHANNEL, args: ['--disable-lcd-text'] })
  async function take(v: Converted) {
    const width = pageWidth(v.size)
    const page = await browser.newPage({ viewport: { width, height: Math.round(width / SHAPE) * 2 }, deviceScaleFactor: WIDTH / width })
    page.on('pageerror', (e) => failures.push(`${v.id}: ${e}`))
    page.on('console', (m) => m.type() === 'error' && failures.push(`${v.id}: ${m.text()}`))
    await page.addInitScript(() => {
      let seed = 7
      Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    })
    await page.route('http://pictures.test/**', async (route) => {
      const path = new URL(route.request().url()).pathname
      if (path === '/') return route.fulfill({ contentType: 'text/html', body: html(v) })
      if (path === '/src/designs/base.ts') return route.fulfill({ contentType: 'text/javascript', body: `export const BASE = ${JSON.stringify(baseCss())}` })
      if (!path.startsWith('/src/')) return route.fulfill({ status: 204 })
      if (path.endsWith('.ts')) return route.fulfill({ contentType: 'text/javascript', body: stripTypeScriptTypes(readFileSync(join(ROOT, path), 'utf8')) })
      await route.fulfill({ path: join(ROOT, path) })
    })
    await page.goto('http://pictures.test/')
    await page.locator('html[data-ready]').waitFor()
    // Those that draw frame by frame rest after 1.5 seconds.
    await page.waitForTimeout(1800)
    for (const mode of MODES) {
      const png = (await page.locator('#' + mode).screenshot({ omitBackground: true })).toString('base64')
      const webp = await page.evaluate(async (data) => {
        const picture = await createImageBitmap(await (await fetch('data:image/png;base64,' + data)).blob())
        const canvas = Object.assign(document.createElement('canvas'), { width: picture.width, height: picture.height })
        canvas.getContext('2d')!.drawImage(picture, 0, 0)
        return canvas.toDataURL('image/webp', 0.8).split(',')[1]
      }, png)
      writeFileSync(join(OUT, `${v.id}-${mode}.webp`), Buffer.from(webp, 'base64'))
    }
    taken.set(v.id, fingerprint(v))
    await page.close()
  }
  // Hand-drawn SVG pictures are not retaken, but their fingerprint still follows the design.
  for (const v of DESIGNS) if (pictureExt(v.id) !== 'webp') taken.set(v.id, fingerprint(v))
  const queue = [...todo]
  await Promise.all(
    Array.from({ length: LANES }, async () => {
      for (let v = queue.shift(); v; v = queue.shift()) await take(v)
    }),
  )
  await browser.close()
  const list = Object.fromEntries(DESIGNS.flatMap(({ id }) => (taken.has(id) || old[id] ? [[id, taken.get(id) ?? old[id]]] : [])))
  writeFileSync(LIST, JSON.stringify(list, null, 2) + '\n')
  console.log(`${taken.size} of ${DESIGNS.length} designs have new pictures`)
  if (failures.length) throw Error(failures.join('\n'))
}
if (import.meta.main) await main(process.argv.slice(2))
