// The records in src/data and the files in public.
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { Script } from 'node:vm'
import badges from '../src/data/badges.json' with { type: 'json' }
import groups from '../src/data/categories.json' with { type: 'json' }
import { ALL_COMPONENTS as components } from '../src/data/all-components.ts'
import featured from '../src/data/featured-badges.json' with { type: 'json' }
import icons from '../src/data/icons.json' with { type: 'json' }
import { PREVIEW_UTILITIES } from '../src/data/preview-css.ts'
import templates from '../src/data/templates.json' with { type: 'json' }
import themes from '../src/data/themes.json' with { type: 'json' }
import { UI_ICONS } from '../src/data/ui-icons.ts'
import { LICENSE_TEXT } from '../src/generator/core/license.ts'
import { POLICY_VERSION } from '../src/lib/account/config.ts'
import { LIBRARY_COUNTS } from '../src/lib/library-counts.ts'
import { fromHash } from '../src/lib/routes.ts'

import { DESIGNS } from '../scripts/build-designs.ts'
import { fingerprint, pictureNames } from '../scripts/build-pictures.ts'
import previews from '../src/data/previews.json' with { type: 'json' }

const ROOT = fileURLToPath(new URL('../', import.meta.url))
const records = [...components, ...templates]

test('every design has a picture of how it looks now', () => {
  const list: Record<string, string> = previews
  const old = DESIGNS.filter((v) => list[v.id] !== fingerprint(v)).map((v) => v.id)
  assert.deepEqual(old, [], 'Run "npm run pictures" and look at the new ones')
  assert.deepEqual(readdirSync(ROOT + 'public/previews').sort(), DESIGNS.flatMap((v) => pictureNames(v.id)).sort())
})
const unique = (list: string[], what: string) => assert.equal(new Set(list).size, list.length, 'Duplicate ' + what)
const luminance = (hex: string) =>
  hex.match(/[a-f\d]{2}/gi)!.reduce((sum, pair, i) => {
    const c = parseInt(pair, 16) / 255
    return sum + (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4) * [0.2126, 0.7152, 0.0722][i]
  }, 0)
const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a) + 0.05, luminance(b) + 0.05]
  return Math.max(x / y, y / x)
}

test('the library has the promised size and nothing twice', () => {
  assert.deepEqual([components.length, templates.length, themes.length, icons.length], [630, 82, 30, 500])
  assert(badges.length >= 500)
  assert.deepEqual(LIBRARY_COUNTS, {
    templates: templates.length,
    components: components.length,
    themes: themes.length,
    icons: icons.length,
    badges: badges.length,
  })
  unique(records.map((v) => v.id), 'design ID')
  unique(records.map((v) => v.html), 'markup')
  unique(icons.map((v) => v.name), 'icon name')
  unique(icons.map((v) => v.path), 'drawing')
  unique(themes.map((v) => v.id), 'theme')
  unique(badges.map(([name]) => name.trim().toLowerCase()), 'badge')
})

test('every design is complete, and its script has no syntax errors', () => {
  const categories = Object.values(groups).flat()
  for (const name of categories) assert(components.some((v) => v.category === name), 'Empty category ' + name)
  for (const item of components) assert(categories.includes(item.category), item.id)
  for (const v of records) {
    assert.match(v.id, /^[a-z0-9]+(-[a-z0-9]+)*$/)
    // Saved designs use this start.
    assert(!v.id.startsWith('local-'), v.id)
    assert.equal(v.slug, v.id)
    assert(Number.isInteger(v.likes) && v.likes >= 0 && Number.isFinite(Date.parse(v.createdAt)), v.id)
    assert(typeof v.featured === 'boolean' && Array.isArray(v.tags), v.id)
    const { purpose, usage, customization, responsive, features, technologies } = v.overview
    for (const text of [v.name, v.category, v.author, v.description, v.html, purpose, usage, customization, responsive]) assert(text.trim(), v.id)
    assert(features.length && technologies.length, v.id)
    new Script(v.javascript, { filename: v.id })
  }
})

test('badges have the format of the badge service', () => {
  for (const [name, label, logo, color = 'white'] of badges) {
    assert(name && /^[^?#\s]+-[\da-f]{6}$/i.test(label), name)
    assert(!logo || !/[&\s]/.test(logo), name)
    assert(['black', 'white'].includes(color), name)
  }
  assert.equal(featured.length, 8, 'two rows of four on the home page')
  for (const row of featured) assert.deepEqual(row, badges.find(([name]) => name === row[0]), row[0])
})

test('every theme is readable', () => {
  for (const { id, colors } of themes) {
    assert.match(id, /^[a-z]+$/)
    for (const value of Object.values(colors)) assert.match(value, /^#[0-9a-f]{6}$/i, id)
    for (const text of ['ink', 'ink2', 'tone'] as const)
      for (const surface of ['bg', 'stage', 'raise', 'hover'] as const)
        assert(contrast(colors[text], colors[surface]) >= 4.5, `${id}: ${text} on ${surface}`)
  }
})

test('the interface draws its icons from the library', () => {
  for (const icon of icons) assert(/^[a-z]+$/.test(icon.name) && icon.category && /^m/i.test(icon.path), icon.name)
  for (const [name, path] of Object.entries(UI_ICONS)) assert.equal(path, icons.find((i) => i.name === name)?.path, name)
})

test('previews have the utilities that designs use', () => {
  for (const name of ['grid', 'gap-3', 'flex', 'justify-between', 'items-center']) assert(PREVIEW_UTILITIES.includes('.' + name), name)
})

test('previews stay in a sandbox without access to the page', () => {
  assert(readFileSync(ROOT + 'src/lib/document.ts', 'utf8').includes("SANDBOX = 'allow-scripts allow-forms'"))
  for (const entry of readdirSync(ROOT + 'src', { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !/\.tsx?$/.test(entry.name)) continue
    const text = readFileSync(`${entry.parentPath}/${entry.name}`, 'utf8')
    assert(!text.includes('allow-same-origin') && !/\beval\(|new Function\(/.test(text), entry.name)
  }
})

test('manifest, fonts and documents exist', () => {
  const manifest = JSON.parse(readFileSync(ROOT + 'public/manifest.webmanifest', 'utf8')) as { icons: { src: string; sizes: string }[] }
  for (const { src, sizes } of [...manifest.icons, { src: 'icons/apple-touch-icon.png', sizes: '180x180' }]) {
    const png = readFileSync(ROOT + 'public/' + src)
    assert.equal(png.readUInt32BE(16) + 'x' + png.readUInt32BE(20), sizes, src)
  }
  const css = readFileSync(ROOT + 'src/fonts/be-vietnam-pro.css', 'utf8')
  const files = [...css.matchAll(/url\(["']?\.\/([^"')]+)/g)].map((m) => m[1])
  assert.equal(files.length, 16)
  for (const file of [...files.map((f) => 'src/fonts/' + f), 'LICENSE', 'OFL.txt', 'PRIVACY.md', 'TERMS.md', 'THIRD_PARTY.md', 'src/data/badges.LICENSE']) assert(existsSync(ROOT + file), file)
})

test('the legal documents say what the code does', () => {
  const read = (file: string) => readFileSync(ROOT + file, 'utf8').replaceAll('\r', '')
  const [year, month, day] = POLICY_VERSION.split('-')
  assert(read('PRIVACY.md').includes(`Cập nhật lần cuối: ${day}/${month}/${year}.`))
  assert.equal(LICENSE_TEXT, read('LICENSE'))
  const { provider, cookie } = { provider: read('src/lib/account/config.ts'), cookie: read('src/lib/analytics.ts') }
  assert(provider.includes("PROVIDERS: Provider[] = ['google']") && cookie.includes('COOKIE_DAYS = 180'), 'PRIVACY.md names Google and 180 days')
  // Nothing in the library comes from another address.
  for (const file of ['components', 'lucian-1', 'lucian-2', 'lucian-3', 'lucian-4', 'lucian-5', 'lucian-6', 'templates']) assert.deepEqual(read(`src/data/${file}.json`).match(/https?:\/\/(?!www\.w3\.org\/2000\/svg|example\.com|shop\.example\.com|localhost|lucianlabs\.dev\/uxui-prompt|api\.lucian\.dev|shop\.dev|lumen\.app|\\)[^\s"'<)]+/g), null, file)
})
test('addresses of the old site lead to the new pages', () => {
  for (const [hash, path] of [
    ['#/', '/'], ['#/components', '/components/'], ['#/component/holo-card', '/component/holo-card/'], ['#/components?q=nut', '/components/?q=nut'],
    ['#/component/local-abc', '/local/?id=local-abc'], ['#/generator?framework=html', '/generator/#framework=html'],
  ]) assert.equal(fromHash(hash), path)
})
