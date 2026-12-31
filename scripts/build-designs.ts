// Turns the 82 templates and 150 components of src/data into React components in src/designs, one
// module each, so that a page loads only the ones it shows. Runs before dev, build and typecheck.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ALL_COMPONENTS as components } from '../src/data/all-components.ts'
import { PREVIEW_BASE } from '../src/data/preview-css.ts'
import templates from '../src/data/templates.json' with { type: 'json' }
import { COMPONENTS, pascal, TEMPLATES } from '../src/generator/catalog/library.ts'
import { accentText, ownPalette, UTILITIES } from '../src/generator/core/library.ts'
import { previewSize } from '../src/lib/preview-size.ts'
import type { LibraryRecord } from '../src/lib/types.ts'

const OUT = fileURLToPath(new URL('../src/designs/', import.meta.url))

// ----- Styles -----
// A design was drawn as a page of its own. Its <html> and <body> become <kf-page> and <kf-body>,
// and lengths and conditions that follow the window follow the box of the component.
const units = (css: string) => css.replace(/(?<![\w.#])(\d*\.?\d+)[sld]?v(h|w|min|max)\b/g, '$1cq$2')
const selectors = (css: string) =>
  css.replace(/([^{};]+)\{/g, (all: string, prelude: string) => {
    if (/^\s*(?:\/\*[\s\S]*?\*\/\s*)*@/.test(prelude)) return all.replace(/@media(?=\s*\((?:max|min)-width)/, '@container')
    return prelude
      .replaceAll(':root', '[data-page]')
      .replace(/(^|[\s,>+~(])(html|body)(?![\w-])/g, (_, before: string, tag: string) => before + (tag === 'html' ? 'kf-page' : 'kf-body'))
      .replace(/[\w-]*::backdrop/g, 'kf-backdrop') + '{'
  })
export const designCss = (css: string) => accentText(units(selectors(css))).replaceAll('var(--on-accent)', 'var(--on-accent, #120d21)')
export const baseCss = () => `:host {
  all: initial;
  display: block;
  position: absolute;
  inset: 0;
  overflow: hidden;
  contain: strict;
  container-type: size;
  content-visibility: auto;
  outline: none;
}
kf-page, kf-body { display: block; }
kf-page { height: 100%; overflow: hidden; outline: none; user-select: none; -webkit-user-select: none; }
kf-body { isolation: isolate; }
kf-page :is(input, textarea, [contenteditable]) { user-select: text; -webkit-user-select: text; }
kf-page[data-rest], kf-page[data-rest] *, kf-page[data-rest] *::before, kf-page[data-rest] *::after { animation-play-state: paused !important; }
kf-backdrop { position: fixed; inset: 0; z-index: 2147483646; background: #0000001a; }
dialog[data-modal] { position: fixed; inset: 0; z-index: 2147483647; margin: auto; }
${Object.entries(UTILITIES).map(([name, css]) => `.${name} { ${css.replace(/\s+/g, ' ')} }`).join('\n')}
${designCss(PREVIEW_BASE).replaceAll('#120d21;', 'var(--on-accent, #120d21);')}`

// ----- Scripts -----
// The parts of a browser window that a script can use. The page of the component provides them.
const PROVIDED = ['document', 'addEventListener', 'setTimeout', 'setInterval', 'requestAnimationFrame', 'matchMedia', 'scrollTo', 'getSelection', 'removeEventListener', 'budget']
export function designCode(js: string) {
  const code = js
    .trim()
    .replace(/^on(?=[a-z]+ = )/gm, '$$page.window.on')
    .replace(/(?<![.\w$])(innerWidth|innerHeight|scrollY)\b/g, '$$page.$1')
    .replace(/\b(\w+)\.client([XY])\b/g, (_, event: string, axis: string) => `$page.${axis.toLowerCase()}(${event})`)
    .replace(/([\w$.]+(?:\([^()]*\))?)\.getBoundingClientRect\(\)/g, '$$page.box($1)')
    .replace(/([\w$.]+)\.showModal\(\)/g, '$$page.modal($1)')
  const used = PROVIDED.filter((name) => new RegExp(`(?<![.\\w$-])${name}\\b`).test(code))
  return (used.length ? `const { ${used.join(', ')} } = $page;\n` : '') + code
}

const literal = (text: string) => '`' + text.replace(/\\|`|\$\{/g, '\\$&') + '`'
const NOTE = '// Written by scripts/build-designs.ts from src/data. Changes here get lost.\n'
export function convert(v: LibraryRecord, template: boolean) {
  const item = (template ? TEMPLATES : COMPONENTS)[v.id]
  return { id: v.id, name: v.name, size: previewSize(v, template), own: item ? ownPalette(item) : true, html: units(v.html.trim()), css: designCss(v.css.trim()), code: designCode(v.javascript) }
}
export type Converted = ReturnType<typeof convert>
export const designObject = ({ id, name, size, own, html, css, code }: Converted) => `{
  id: ${JSON.stringify(id)},
  name: ${JSON.stringify(name)},
  size: ${JSON.stringify(size)},
  own: ${own},
  html: ${literal(html)},
  css: ${literal(css)},${code && `\n  run($page) {\n${code}\n  },`}
}`
export const DESIGNS = [
  ...(components as LibraryRecord[]).map((v) => convert(v, false)),
  ...(templates as LibraryRecord[]).map((v) => convert(v, true)),
]

if (import.meta.main) {
  const files = new Map(
    DESIGNS.map((v) => [`${v.id}.ts`, `// @ts-nocheck\n${NOTE}import { design } from '../components/design'\n\nexport const ${pascal(v.id)} = design(${designObject(v)})\n`]),
  )
  files.set('base.ts', `${NOTE}export const BASE = ${literal(baseCss())}\n`)
  files.set('index.ts', `${NOTE}import type { DesignComponent } from '../components/design'

export const DESIGNS: Record<string, (() => Promise<DesignComponent>) | undefined> = {
${DESIGNS.map(({ id }) => `  '${id}': () => import('./${id}').then((m) => m.${pascal(id)}),`).join('\n')}
}
`)
  mkdirSync(OUT, { recursive: true })
  for (const name of readdirSync(OUT)) if (!files.has(name)) rmSync(join(OUT, name))
  // Files that stay the same are left alone, so a running dev server has nothing to do.
  let written = 0
  for (const [name, text] of files) {
    const path = join(OUT, name)
    if (existsSync(path) && readFileSync(path, 'utf8') === text) continue
    writeFileSync(path, text)
    written++
  }
  const card = (v: LibraryRecord, template = false) => ({ id: v.id, name: v.name, category: v.category, description: v.description, tags: v.tags, featured: v.featured, likes: v.likes, createdAt: v.createdAt, nameEn: v.nameEn, descriptionEn: v.descriptionEn, hot: v.hot, ...(template && { template }) })
  const index = JSON.stringify([...(components as LibraryRecord[]).map((v) => card(v)), ...(templates as LibraryRecord[]).map((v) => card(v, true))])
  const indexPath = fileURLToPath(new URL('../src/data/card-index.json', import.meta.url))
  if (!existsSync(indexPath) || readFileSync(indexPath, 'utf8') !== index) writeFileSync(indexPath, index)
  console.log(`${DESIGNS.length} designs as components, ${written} files written`)
}
