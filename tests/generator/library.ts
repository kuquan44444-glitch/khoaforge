// Shows all 81 templates and 150 components three times: as designed, as the component in a generated
// project, and as the component on this site. Compares the pictures. Time and random numbers are fixed. Uses Playwright's
// Chromium (npx playwright install chromium), or CHANNEL=chrome.
//   npm run test:library [-- id id]        OUT=<dir> keeps the pictures of the differences
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { join } from 'node:path'
import { chromium, type BrowserContext, type Page } from 'playwright'
import { DESIGNS, designObject } from '../../scripts/build-designs.ts'
import { PREVIEW_BASE, PREVIEW_UTILITIES } from '../../src/data/preview-css.ts'
import { COMPONENTS, TEMPLATES } from '../../src/generator/catalog/library.ts'
import { themeOf } from '../../src/generator/catalog/themes.ts'
import { renderItem } from '../../src/generator/core/generate.ts'
import type { LibraryItem } from '../../src/generator/types.ts'
import { annotate } from '../annotate.ts'

const all = { ...TEMPLATES, ...COMPONENTS }
const only = process.argv.slice(2)
const items = Object.values(all).filter((x) => !only.length || only.includes(x.id))
// The preview pages of the site and its themes name slightly different colours.
const COLORS = Object.entries(themeOf('dark').colors).map(([name, value]) => `--${name}: ${value};`).join(' ')
// Both pages need the same language, because browsers hyphenate the languages they know.
const original = (v: LibraryItem) => `<!doctype html><html lang="en" data-theme="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>
${PREVIEW_UTILITIES}\n${PREVIEW_BASE}\n:root[data-theme] { ${COLORS} }\n${v.css}</style></head><body>
${v.html}
<script>
${v.js.replace(/<\/script/gi, '<\\/script')}
</script></body></html>`

const designs = new Map(DESIGNS.map((v) => [v.id, v]))
const onSite = (id: string) => `<!doctype html><html lang="en"><meta charset="utf-8"><div id="host"></div>
<script type="module">
import { openPage } from '/src/lib/design-page.ts'
openPage(document.querySelector('#host'), ${designObject({ ...designs.get(id)!, own: false }).replace(/<\/script/gi, '<\\/script')}, { card: false, still: false, mode: 'dark', colors: ${JSON.stringify(themeOf('dark').colors)} })
</script></html>`

type Kind = 'original' | 'component' | 'site'
// Text smoothing depends on the layer a text is painted on, not on the design.
const browser = await chromium.launch({ channel: process.env.CHANNEL, args: ['--disable-lcd-text'] })
const OUT = process.env.OUT
if (OUT) mkdirSync(OUT, { recursive: true })
// Differences that are meant to be there. Their scripts still have to run without errors.
const EXPECTED = new Set([
  'feature-stepper', // goes to its next step when an animation ends, and taking a picture ends animations
  'weight-wave', // its letters follow the width of the place it is shown in, not of the window
])
const failures: string[] = []
function report(name: string, reason: string) {
  failures.push(`${name}: ${reason}`)
  console.log(`FAIL ${name}: ${reason}`)
}
async function shot(context: BrowserContext, item: LibraryItem, kind: Kind) {
  const page = await context.newPage()
  const problems: string[] = []
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()))
  page.on('pageerror', (e) => problems.push(String(e)))
  await page.addInitScript(() => {
    let seed = 7
    Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  })
  await page.clock.install({ time: new Date('2026-01-05T09:41:00') })
  await page.clock.pauseAt(new Date('2026-01-05T09:41:01'))
  await page.goto(`http://library.test/${kind}/${item.id}`)
  // The clock stands still from here on, so both pages see the same number of frames.
  await page.waitForTimeout(160)
  await page.clock.runFor(1200)
  await page.waitForTimeout(30)
  const picture = await page.screenshot({ animations: 'disabled', caret: 'hide' })
  if (kind === 'component' && item.js && !(await page.evaluate((id) => id in (0, eval)('KhoaForge'), item.id))) problems.push('no script')
  await page.close()
  return { picture, problems }
}
async function compare(page: Page, a: Buffer, b: Buffer) {
  return page.evaluate(async (urls) => {
    const pixels = await Promise.all(urls.map(async (url) => {
      const image = await createImageBitmap(await (await fetch(url)).blob())
      const context = new OffscreenCanvas(image.width, image.height).getContext('2d')!
      context.drawImage(image, 0, 0)
      return context.getImageData(0, 0, image.width, image.height).data
    }))
    let different = 0
    for (let i = 0; i < pixels[0].length; i += 4)
      if (Math.abs(pixels[0][i] - pixels[1][i]) + Math.abs(pixels[0][i + 1] - pixels[1][i + 1]) + Math.abs(pixels[0][i + 2] - pixels[1][i + 2]) > 48) different++
    return (different * 400) / pixels[0].length
  }, [a, b].map((x) => 'data:image/png;base64,' + x.toString('base64')))
}
// KIND=site or KIND=component compares only that one.
const kinds = (['component', 'site'] as const).filter((kind) => !process.env.KIND || process.env.KIND === kind)
const queue = items.flatMap((item) => kinds.map((kind): [LibraryItem, Kind] => [item, kind]))
const amount = queue.length
await Promise.all(Array.from({ length: Math.min(8, queue.length) }, async () => {
  const context = await browser.newContext({ viewport: { width: 1000, height: 700 } })
  await context.route('http://library.test/**', async (route) => {
    const { pathname } = new URL(route.request().url())
    if (pathname.startsWith('/src/')) {
      const code = stripTypeScriptTypes(readFileSync(new URL('../..' + pathname, import.meta.url), 'utf8'))
      return route.fulfill({ contentType: 'text/javascript', body: code })
    }
    const [, kind, id] = pathname.split('/')
    if (!all[id]) return route.fulfill({ status: 204 })
    route.fulfill({ contentType: 'text/html', body: kind === 'original' ? original(all[id]) : kind === 'site' ? onSite(id) : await renderItem(all[id], 'dark') })
  })
  const judge = await context.newPage()
  const look = async (item: LibraryItem, kind: Kind) => {
    const [a, b] = [await shot(context, item, 'original'), await shot(context, item, kind)]
    const difference = a.picture.equals(b.picture) ? 0 : await compare(judge, a.picture, b.picture)
    const news = b.problems.filter((x) => !a.problems.includes(x))
    return { a, b, difference, news, failed: (difference > 0.3 && !EXPECTED.has(item.id)) || news.length > 0 }
  }
  for (let next = queue.shift(); next; next = queue.shift()) {
    const [item, kind] = next
    const name = `${item.id} (${kind})`
    try {
      let result = await look(item, kind)
      // A busy machine can paint one of the two late, so a difference has to show up twice.
      if (result.failed) result = await look(item, kind)
      const { a, b, difference, news } = result
      if (result.failed) {
        report(name, `${difference.toFixed(2)}% differs ${news.join(' | ').slice(0, 300)}`)
        if (OUT) [a, b].forEach((x, i) => writeFileSync(join(OUT, `${item.id}-${i ? kind : 'original'}.png`), x.picture))
      }
    } catch (error) {
      report(name, String(error).slice(0, 300))
    }
  }
  await context.close()
}))
await browser.close()
console.log(`${amount - failures.length} of ${amount} components look as designed`)
if (failures.length) annotate('Pictures', failures.join('\n').slice(0, 60000))
process.exitCode = failures.length ? 1 : 0
