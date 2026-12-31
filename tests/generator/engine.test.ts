import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { Script } from 'node:vm'
import { BADGES } from '../../src/generator/catalog/badges.ts'
import { DEPENDENCIES, dependenciesOf } from '../../src/generator/catalog/dependencies.ts'
import { FRAMEWORKS } from '../../src/generator/catalog/frameworks.ts'
import { PRESETS } from '../../src/generator/catalog/presets.ts'
import { check, ConfigError, generateBadges, generateIcons, generateProject, renderItem, renderPreview } from '../../src/generator/core/generate.ts'
import { fromParams, toParams } from '../../src/generator/core/share.ts'
import { applyEdits, currentText, movePages, pictureOf, setLink, setPicture, setText, slotsOf, textKeys } from '../../src/generator/core/edits.ts'
import { generateItem, registryBase, registryItem } from '../../src/generator/core/item.ts'
import { fromFile, load, store, toFile } from '../../src/generator/core/storage.ts'
import { defaultConfig, slugify, switchFramework, validate } from '../../src/generator/core/validate.ts'
import { safePath } from '../../src/generator/core/vfs.ts'
import { buildZip, crc32 } from '../../src/generator/core/zip.ts'
import { COMPONENT_IDS, COMPONENTS, ICON_IDS, iconOf, ICONS, TEMPLATE_IDS, TEMPLATES } from '../../src/generator/catalog/library.ts'
import { newTheme, THEME_IDS, themeOf } from '../../src/generator/catalog/themes.ts'
import { classesOf, itemCss, itemJs, UTILITIES } from '../../src/generator/core/library.ts'
import type { Config, CustomTheme, FrameworkId, PackageManager, Page, ProjectFile } from '../../src/generator/types.ts'

type Result = { files: ProjectFile[] }
const IDS = Object.keys(FRAMEWORKS) as FrameworkId[]
const NODE = IDS.filter((id) => FRAMEWORKS[id].packageManagers.length)
const BADGE_IDS = BADGES.map((b) => b.id)
// Wrong values are part of the tests, so a change may hold anything.
const make = (framework: FrameworkId, change?: object) => ({ ...defaultConfig(framework), ...change }) as Config
const valid = (config: Config) => {
  const result = validate(config).config
  assert(result)
  return result
}
const paths = (result: Result) => result.files.map((f) => f.path)
function text(result: Result, path: string) {
  const file = result.files.find((f) => f.path === path)
  assert(file, 'Missing file ' + path)
  return file.content
}
const all = (result: Result) => result.files.map((f) => f.content).join('\n')
const pkg = (result: Result): Record<string, Record<string, string>> => JSON.parse(text(result, 'package.json'))
const codes = (config: unknown) => check(config).errors.map((e) => e.code)
const FULL = {
  selectedComponents: ['holo-card', 'feature-grid'], themeIds: ['light', 'dark', 'ocean'], defaultThemeId: 'dark', selectedIcons: ['home', 'bell'],
  selectedBadges: ['success', 'count'], badgeOptions: { success: { icon: 'bell' } },
}

const page = (path: string, name: string, design: string | string[]): Page => ({ path, name, ...(typeof design === 'string' ? { templateId: design, blocks: [] } : { templateId: '', blocks: design }) })
const OWN: CustomTheme = { ...newTheme(themeOf('light'), [], 'Biển Đêm')!, radius: 0.5, font: 'serif' }
const SITE = {
  pages: [page('', 'Trang chủ', ['mega-navbar', 'star-warp', 'pro-pricing', 'studio-footer']), page('bang-gia', `Bảng "giá" & <b>'s {x} @y $z`, ['plan-comparison', 'faq-stack']), page('blog', 'Blog', 'field-notes'), page('dang-nhap', 'Đăng nhập', 'curtain-auth')],
  customThemes: [OWN], themeIds: ['dark', 'custom-1'], defaultThemeId: 'custom-1',
}

// Every relative import has to point at a generated file.
function assertImports(result: Result) {
  const known = new Set(paths(result))
  for (const file of result.files.filter((f) => /\.(jsx?|tsx?|vue|svelte|astro|css)$/.test(f.path)))
    for (const [, target] of file.content.matchAll(/(?:from |import |import\(|templateUrl: )'(\.[^']+)'/g)) {
      if (target.includes('.nuxt/')) continue
      const base = new URL(target, 'http://x/' + file.path).pathname.slice(1)
      const options = ['', '.ts', '.tsx', '.js', '.jsx', '/index.ts', '/index.js'].map((end) => base + end)
      assert(options.some((o) => known.has(o)), `${file.path} imports ${target}`)
    }
}
// Every package import is declared, and every runtime dependency is used.
function assertPackages(result: Result) {
  const { dependencies = {}, devDependencies = {} } = pkg(result)
  const declared = { ...dependencies, ...devDependencies }
  const used = new Set<string>()
  for (const file of result.files.filter((f) => /\.(m?jsx?|m?tsx?|vue|svelte|astro|css)$/.test(f.path)))
    for (const [, name] of file.content.matchAll(/(?:from |import )'((?:@[^/']+\/)?[a-z][^/']*)/g)) {
      if (/^(astro|node):/.test(name)) continue
      used.add(name)
      assert(declared[name], `${file.path} imports ${name}`)
    }
  for (const name of Object.keys(dependencies)) assert(used.has(name) || ['react', 'react-dom', 'next', 'nuxt', 'vue', 'vue-router', '@pinia/nuxt', 'pinia', 'tslib', '@angular/common', '@angular/compiler', 'rxjs', 'astro'].includes(name), 'Unused package ' + name)
}

const clean = (source: string) => source.replace(/(typeof \w+|[=!]==?|\|\||:|,|\?|\() ?'?undefined'?|undefined[;,)]|NaN\(|isNaN|\/\/.*|=== undefined/g, '')
test('every framework works with every template', async () => {
  for (const framework of IDS)
    for (const templateId of TEMPLATE_IDS) {
      const result = await generateProject(make(framework, { templateId }))
      assert(all(result).includes('kf-' + templateId), `${framework} ${templateId}`)
      if (NODE.includes(framework)) {
        assertImports(result)
        assertPackages(result)
      }
      // The library scripts themselves may use these words.
      const own = result.files.filter((f) => !/(library|templates)\/.*\.js$/.test(f.path)).map((f) => f.content).join('\n')
      assert(!/\[object Object\]|\bundefined\b|\bNaN\b|\bfalse<|>false\b/.test(clean(own)), `${framework} ${templateId}`)
    }
})

test('every framework can hold the whole library', async () => {
  const everything = { selectedComponents: COMPONENT_IDS, themeIds: THEME_IDS, selectedIcons: ICON_IDS, selectedBadges: BADGE_IDS }
  for (const framework of IDS) {
    const result = await generateProject(make(framework, everything))
    const source = all(result)
    for (const id of COMPONENT_IDS) assert(source.includes('kf-' + id), `${framework} ${id}`)
    for (const { name, path } of ICONS) assert(source.includes(path), `${framework} ${name}`)
    if (NODE.includes(framework)) assertImports(result)
    // TypeScript on Windows and macOS mixes up Mixtape.tsx and mixtape.js.
    const stems = paths(result).filter((p) => /\.(jsx?|tsx?)$/.test(p)).map((p) => p.toLowerCase().replace(/\.\w+$/, ''))
    assert.equal(new Set(stems).size, stems.length, framework)
    assert.equal(new Set(paths(result).map((p) => p.toLowerCase())).size, result.files.length, framework + ' file names')
  }
})

test('the library is complete and its styles stay in their element', () => {
  assert.deepEqual([TEMPLATE_IDS, COMPONENT_IDS, THEME_IDS, ICON_IDS].map((x) => x.length), [81, 150, 30, 500])
  assert(!TEMPLATE_IDS.some((id) => COMPONENT_IDS.includes(id)))
  const components = [...Object.values(TEMPLATES), ...Object.values(COMPONENTS)]
  assert.equal(new Set(components.map((x) => x.component.toLowerCase())).size, 231)
  for (const item of components) {
    const css = itemCss(item)
    assert(css.includes(`@scope (.kf-${item.id})`))
    assert(!/(^|[\s,}])(html|body|:root)(?![\w-:])[^{}]*\{/.test(css.replace(/\/\*[\s\S]*?\*\//g, '')), item.id)
    for (const [, name] of css.matchAll(/@keyframes\s+([\w-]+)/g)) assert(name.startsWith(item.id), item.id + ' ' + name)
    for (const name of classesOf(item)) if (/^(flex|grid|gap-|items-|justify-|p[xy]?-|m[xy]?-|text-|bg-|w-|h-)/.test(name) && !item.css.includes('.' + name)) assert(name in UTILITIES, `${item.id} uses ${name}`)
  }
})

test('every dependency works alone, and only adds what it needs', async () => {
  for (const framework of NODE)
    for (const language of FRAMEWORKS[framework].languages)
      for (const id of dependenciesOf(framework)) {
        const result = await generateProject(make(framework, { language, deps: [id] }))
        assertImports(result)
        assertPackages(result)
        const has = paths(result).some((p) => /^(tsconfig|.*\.tsx?$)/.test(p))
        assert.equal(has, language === 'typescript', `${framework} ${language}`)
      }
})

test('presets generate', async () => {
  for (const { id, config } of PRESETS) assert((await generateProject({ ...defaultConfig(config.framework), ...config })).files.length > 5, id)
})

test('the same configuration gives the same archive', async () => {
  const once = async () => {
    const r = await generateProject(make('react-vite', FULL))
    return Buffer.from(buildZip(r.metadata.root, r.files))
  }
  assert((await once()).equals(await once()))
})

test('a project holds no lockfile, secrets or build output', async () => {
  for (const framework of NODE)
    for (const packageManager of ['npm', 'pnpm', 'yarn'] satisfies PackageManager[]) {
      const list = paths(await generateProject(make(framework, { ...FULL, packageManager, deps: dependenciesOf(framework).filter((id) => id !== 'redux') })))
      assert(!list.some((p) => /node_modules|(^|\/)(\.env|\.git\/|dist\/)|lock|\.zip$/.test(p)), list.join())
    }
})

// ----- Template -----
test('exactly one template, and choosing another replaces it', async () => {
  const list = paths(await generateProject(make('react-vite', { templateId: 'field-notes' })))
  assert.deepEqual(list.filter((p) => /^src\/templates\/.*\.tsx$/.test(p)), ['src/templates/field-notes/FieldNotes.tsx'])
  assert.deepEqual(codes(make('react-vite', { templateId: ['field-notes', 'saas-landing'] })), ['choice'])
  assert.deepEqual(codes(make('react-vite', { pages: undefined })), ['noPage'])
})

test('only the selected components are included', async () => {
  for (const framework of IDS) {
    const one = all(await generateProject(make(framework, { selectedComponents: ['holo-card'] })))
    assert(one.includes('kf-holo-card') && !one.includes('kf-feature-grid'), framework)
    assert(!paths(await generateProject(make(framework))).some((p) => /holo|views\/Library|library\.html|LibraryPage|LibraryView|library_page|pages\/library/i.test(p)), framework)
  }
  assert(codes(make('react-vite', { selectedComponents: ['nope'] })).includes('unknownIds'))
})

test('previews are closed documents', async () => {
  const pages = [await renderPreview(make('nuxt', FULL)), await renderPreview(make('nuxt', FULL), { page: 'library' }), await renderItem(COMPONENTS['holo-card'], 'dark')]
  for (const page of pages) assert.match(page, /default-src 'none'/)
  assert(pages[0].includes('kf-saas-landing') && !pages[0].includes('kf-holo-card') && pages[1].includes('kf-holo-card'))
})

// ----- Pages -----
test('every framework builds several pages, a menu and pages made of components', async () => {
  for (const framework of IDS)
    for (const language of FRAMEWORKS[framework].languages) {
      const result = await generateProject(make(framework, { ...SITE, language, deps: dependenciesOf(framework).filter((id) => id !== 'redux') }))
      const source = all(result)
      for (const id of ['mega-navbar', 'star-warp', 'studio-footer', 'faq-stack', 'field-notes', 'curtain-auth']) assert(source.includes('kf-' + id), `${framework} ${id}`)
      assert(source.includes('site-nav') || framework === 'flutter-web', framework)
      assert((framework === 'vaadin' || !source.includes('<b>\'s')) && !/\[object Object\]/.test(source), framework)
      const own = result.files.filter((f) => !/(library|templates|components)\/.*\.js$/.test(f.path)).map((f) => f.content).join('\n')
      assert(!/\bundefined\b|\bNaN\b/.test(clean(own)), framework)
      // Nothing was selected for the library page, so there is none.
      assert(!paths(result).some((p) => /views\/Library|library\.html|LibraryPage|LibraryView|library_page/.test(p)), framework)
      if (!NODE.includes(framework)) continue
      assertImports(result)
      assertPackages(result)
      assert.equal(!!pkg(result).dependencies['react-router'], framework === 'react-vite')
      if (framework === 'vue-vite') assert(pkg(result).dependencies['vue-router'])
    }
  // The router comes along without being asked for.
  assert(pkg(await generateProject(make('react-vite', SITE))).dependencies['react-router'] && pkg(await generateProject(make('vue-vite', SITE))).dependencies['vue-router'])
  const { files } = await generateProject(make('html', SITE))
  assert.deepEqual(files.map((f) => f.path).filter((p) => p.endsWith('.html')), ['bang-gia.html', 'blog.html', 'dang-nhap.html', 'index.html'])
})

test('no condition of a generator ends up in the source', async () => {
  for (const framework of IDS)
    for (const site of [{}, SITE])
      for (const themeIds of [['dark'], ['dark', 'light']])
        for (const deps of [[], dependenciesOf(framework).filter((id) => !['redux', 'tailwind'].includes(id))])
          for (const selectedComponents of [[], ['holo-card']]) {
            const { files } = await generateProject(make(framework, { ...site, themeIds, defaultThemeId: 'dark', deps, selectedComponents }))
            // The scripts of library items are not written by a generator.
            const wrong = files.filter((f) => !/\.js$/.test(f.path) || f.path.startsWith('src/config')).filter((f) => /[\w'`>)}]false\b|\bfalse[A-Z<{]|[\w>)}]undefined\b/.test(f.content))
            assert.deepEqual(wrong.map((f) => f.path), [], `${framework} ${deps.join()}`)
          }
})

test('one page has no menu and no router', async () => {
  for (const framework of IDS) assert(!/site-nav|SiteNav|site_page/.test(all(await generateProject(make(framework)))), framework)
  const alone = await generateProject(make('react-vite', { pages: SITE.pages.slice(0, 1) }))
  assert(!pkg(alone).dependencies['react-router'] && paths(alone).includes('src/views/HomeView.tsx') && !paths(alone).some((p) => p.startsWith('src/templates/')))
})

test('page validation', () => {
  const home = page('', 'Home', 'saas-landing')
  const wrong = (...pages: unknown[]) => codes(make('react-vite', { pages: [home, ...pages] }))
  assert.deepEqual(wrong(page('a', 'A', 'field-notes')), [])
  for (const [path, code] of [['', 'noPath'], ['Bảng giá', 'path'], ['../x', 'path'], ['2026', 'path'], ['library', 'reservedPath'], ['con', 'reservedPath'], ['a'.repeat(41), 'longPath']])
    assert.deepEqual(wrong(page(path, 'A', 'field-notes')), [code], path)
  assert.deepEqual(wrong(page('a-b', 'A', 'field-notes'), page('ab', 'B', 'field-notes')), ['samePath'])
  assert.deepEqual(wrong(page('a', 'home', 'field-notes')), ['samePageName'])
  assert.deepEqual(wrong(page('a', ' ', 'field-notes')), ['noPageName'])
  assert.deepEqual(wrong(page('a', 'A', [])), ['emptyPage'])
  assert.deepEqual(wrong(page('a', 'A', ['nope', 'pro-pricing'])), ['unknownIds'])
  assert.deepEqual(wrong(...Array.from({ length: 12 }, (_, i) => page('p' + i, 'P' + i, 'field-notes'))), ['tooManyPages'])
  assert(wrong(null, 5, {}).length)
})

test('previews show any page, also an unfinished one', async () => {
  const config = make('nuxt', { ...SITE, pages: [...SITE.pages, page('', '', [])] })
  assert((await renderPreview(config)).includes('kf-star-warp'))
  const second = await renderPreview(config, { page: 1 })
  assert(second.includes('kf-faq-stack') && !second.includes('kf-star-warp') && second.includes('site-nav'))
  assert(!second.includes("<b>'s"))
  assert((await renderPreview(config, { page: 4 })).includes('page-blocks'))
})

test('a component in a page is drawn after the ones before it', async () => {
  const text = await renderPreview(make('html', SITE))
  const at = SITE.pages[0].blocks.map((id) => text.indexOf(`data-item="${id}"`))
  assert.deepEqual(at, at.toSorted((a, b) => a - b))
})

// ----- Themes -----
test('own themes reach every framework, with corners and font', async () => {
  for (const framework of IDS) {
    const result = await generateProject(make(framework, SITE))
    const css = text(result, paths(result).find((p) => p.endsWith('/themes.css'))!)
    assert(css.startsWith(":root,\n[data-theme='custom-1']"), framework)
    assert(css.includes('--roundness: 0.5;') && css.includes('--theme-font: Charter'), framework)
    assert(all(result).includes('Biển Đêm') && all(result).includes('* var(--roundness, 1)'), framework)
  }
  // Without one, the styles stay as short as before.
  assert(!all(await generateProject(make('html'))).includes('--roundness'))
})

test('own themes are checked before they are used', () => {
  const wrong = (change: object) => codes(make('react-vite', { ...SITE, customThemes: [{ ...OWN, ...change }] }))
  assert.deepEqual(wrong({}), [])
  for (const change of [{ colors: { ...OWN.colors, text: 'red;}' } }, { radius: 9 }, { font: 'x' }, { id: 'dark' }, { colors: null }]) assert(wrong(change).includes('customTheme'), JSON.stringify(change))
  assert(wrong({ name: '<>' }).includes('noThemeName'))
  assert.equal(valid(make('react-vite', { ...SITE, customThemes: [{ ...OWN, name: `A'); <b>\`\${x}` }] })).customThemes[0].name, 'A bx')
})

test('one theme has no switcher, several themes do', async () => {
  for (const framework of IDS) {
    const one = await generateProject(make(framework, { themeIds: ['ocean'], defaultThemeId: 'ocean' }))
    assert(!/ThemeSwitcher|theme-switcher'|data-theme='|'my-awesome-app:theme'/.test(all(one)), framework)
    assert(!paths(one).some((p) => /theme-|ThemeP|use-theme|theme\.js|ThemeS|theme_s/.test(p)), framework)
    const many = await generateProject(make(framework, FULL))
    assert(/localStorage/.test(all(many)) && /<select|DropdownButton/.test(all(many)), framework)
    const css = text(many, paths(many).find((p) => p.endsWith('/themes.css'))!)
    assert.deepEqual([...css.matchAll(/data-theme='(\w+)'/g)].map((m) => m[1]).sort(), ['dark', 'light', 'ocean'])
    assert(css.startsWith(":root,\n[data-theme='dark']"), 'the default comes first')
  }
})

test('theme validation', () => {
  assert(codes(make('react-vite', { themeIds: [] })).includes('noTheme'))
  assert.deepEqual(codes(make('react-vite', { themeIds: ['dark', 'dark'] })), ['duplicate'])
  assert.deepEqual(codes(make('react-vite', { defaultThemeId: 'light' })), ['defaultTheme'])
  assert(codes(make('react-vite', { themeIds: ['nope'] })).includes('unknownIds'))
})

// ----- Icons -----
test('only the selected icons are included, and none comes from a package', async () => {
  const [home, search] = ['home', 'search'].map((name) => iconOf.get(name)!.path)
  for (const framework of IDS) {
    const result = await generateProject(make(framework, { selectedIcons: ['home'] }))
    assert(all(result).includes(home) && !all(result).includes(search), framework)
    assert(!/lucide|heroicons/i.test(all(result)), framework)
  }
})

test('icon validation', async () => {
  assert.deepEqual(codes(make('react-vite', { iconColor: 'red;}' })), ['color'])
  await assert.rejects(generateProject(make('react-vite', { selectedIcons: ['not-an-icon'] })), ConfigError)
})

test('icon download holds the drawings and a list', async () => {
  const one = await generateIcons(make('vue-vite', { selectedIcons: ['home'], iconSize: 32, iconColor: '#ff0000' }))
  assert.deepEqual(paths(one), ['icons.json', 'KHOAFORGE-LICENSE.txt', 'README.md', 'svg/home.svg'].sort((a, b) => paths(one).indexOf(a) - paths(one).indexOf(b)))
  assert.match(text(one, 'svg/home.svg'), /^<svg [^>]*width="32"[^>]*stroke="#ff0000"/)
  assert.equal((await generateIcons(make('vue-vite', { selectedIcons: ICON_IDS }))).files.length, 503)
  await assert.rejects(generateIcons(make('vue-vite')), ConfigError)
})

// ----- Badges -----
test('the badge component holds only the selected variants', async () => {
  for (const [framework, path] of [['react-vite', 'Badge.tsx'], ['vue-vite', 'Badge.vue'], ['svelte-vite', 'Badge.svelte'], ['nextjs', 'Badge.tsx'], ['nuxt', 'Badge.vue'], ['sveltekit', 'Badge.svelte'], ['astro', 'Badge.astro'], ['angular', 'badge.ts']] as const) {
    const source = text(await generateProject(make(framework, { selectedBadges: ['success', 'pill'] })), 'src/components/ui/' + path)
    assert.match(source, /success: \{/)
    assert.doesNotMatch(source, /warning: \{|icon/)
    assert(!paths(await generateProject(make(framework))).some((p) => /badge/i.test(p)))
  }
})

test('badge download works for every framework', async () => {
  for (const framework of IDS) {
    const kit = await generateBadges(make(framework, FULL))
    for (const path of ['README.md', 'badge.css', 'example.html', 'themes.css', 'tokens.css']) assert(paths(kit).includes(path), path)
    if (NODE.includes(framework)) assertImports(kit)
  }
  await assert.rejects(generateBadges(make('react-vite')), ConfigError)
})

test('badge validation', () => {
  assert(codes(make('react-vite', { selectedBadges: ['nope'] })).includes('unknownIds'))
  assert(codes(make('react-vite', { selectedBadges: ['info'], badgeOptions: { info: { tone: 'red' } } })).includes('badgeOption'))
  assert(codes(make('react-vite', { selectedBadges: ['info'], badgeOptions: { info: { icon: 'home' } } })).includes('badgeIcon'))
})

// ----- Dependencies -----
test('conflicts are explained with working fixes', () => {
  const config = make('react-vite', { deps: ['zustand', 'redux'] })
  const [error] = check(config).errors
  assert.equal(error.code, 'exclusive')
  assert(error.fixes?.length)
  for (const fix of error.fixes)
    assert.deepEqual(codes({ ...config, deps: config.deps.filter((id) => !fix.some((s) => s.remove === id)) }), [])
  assert.deepEqual(codes(make('vue-vite', { deps: ['radix'] })), ['unsupported'])
  assert.deepEqual(codes(make('vue-vite', { deps: ['zustand'] })), ['unsupportedInstead'])
  assert.deepEqual(codes(make('react-vite', { deps: ['constructor'] })), ['unknown'])
  assert.deepEqual(codes(make('react-vite', { name: 'react' })), ['nameIsPackage'])
})

test('no package is listed twice, and every catalog entry is documented', () => {
  for (const framework of NODE) {
    const { packages } = check(make(framework, { deps: dependenciesOf(framework) })).resolution!
    const names = [...packages.prod, ...packages.dev].map((p) => p.name)
    assert.equal(new Set(names).size, names.length)
    assert(!names.some((name) => /express|fastify|nestjs|prisma|drizzle|mongo|jsonwebtoken/.test(name)))
  }
  for (const [id, d] of Object.entries(DEPENDENCIES)) assert(d.name && d.text.length === 2 && d.frameworks.length, id)
})

// ----- Untrusted input -----
test('names', () => {
  for (const [name, code] of [['', 'required'], ['My App', 'slug'], ['../x', 'slug'], ['con', 'reserved'], ['a'.repeat(65), 'long']])
    assert.deepEqual(codes(make('html', { name })), [code], name)
  assert.equal(slugify('Ứng dụng Đẹp!'), 'ung-dung-dep')
  for (const path of ['../a', '/a', 'a//b', 'a\\b', 'C:/a', 'con.txt', 'a/.', '']) assert(!safePath(path), path)
})

test('text cannot break out of any file', async () => {
  const nasty = `</script><script>alert(1)</script> {evil} \${x} \`y\` "q" 'a' --> *//*`
  for (const framework of IDS) {
    const result = await generateProject(make(framework, { ...FULL, description: nasty, author: nasty, badgeOptions: { success: { text: '</script>{x}' } } }))
    for (const file of result.files.filter((f) => /\.(html|vue|svelte|astro|razor|tsx)$/.test(f.path)))
      assert(!file.content.includes('<script>alert(1)') && !file.content.includes('>{evil}'), framework + ' ' + file.path)
    if (NODE.includes(framework)) pkg(result)
  }
  assert(!(await renderPreview(make('html', { description: nasty }))).includes('<script>alert(1)'))
})

test('validation survives any input', () => {
  for (const input of [null, 5, [], {}, { framework: '__proto__' }, { framework: 'react-vite', deps: 'x', themeIds: {}, badgeOptions: null, name: {} }])
    assert(validate(input).errors.length > 0)
})

// ----- Sharing and storage -----
test('a shared link restores the configuration', () => {
  for (const config of [make('nextjs', { ...FULL, name: 'shared-app', description: 'Xin chào & "bạn"', packageManager: 'pnpm', iconStroke: 1.5, iconColor: '#112233', deps: ['zod', 'eslint'], badgeOptions: { success: { text: 'Đã xong, a~b', tone: 'info' } } }), make('html', { templateId: 'field-notes' }), make('vue-vite', { ...SITE, name: 'site' }), make('angular', { selectedIcons: ICON_IDS, selectedComponents: COMPONENT_IDS, themeIds: THEME_IDS })]) {
    const clean = valid(config)
    const { config: back, ignored } = fromParams(new URLSearchParams(toParams(clean).toString()))!
    assert.deepEqual(back, clean)
    assert.deepEqual(ignored, [])
    assert(toParams(clean).toString().length < 900)
  }
})

test('a broken link never gives a broken configuration', () => {
  const read = (query: string) => fromParams(new URLSearchParams(query))
  assert.equal(read('page=2'), null)
  assert.equal(read('framework=cobol')?.config, null)
  assert.equal(read('framework=html&schema=99')?.config, null)
  const link = read('framework=vue-vite&template=margin-docs&themes=nope,dark&theme=rose&deps=zod,radix,%3Cb%3E&name=../x&badge.info.text=a&evil=1&color=url(x)&size=9999&icons=a')
  assert(link?.config)
  const { config, ignored } = link
  assert.deepEqual([config.pages[0].templateId, config.themeIds, config.defaultThemeId, config.deps], ['margin-docs', ['dark'], 'dark', ['zod']])
  for (const key of ['themes', 'theme', 'radix', 'name', 'evil', 'color', 'size', 'icons']) assert(ignored.includes(key), key)
  assert.deepEqual(validate(config).errors, [])
})

test('storage keeps a valid configuration and ignores the rest', () => {
  const data: Record<string, string> = {}
  const storage = { getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => void (data[k] = v), removeItem: (k: string) => void delete data[k] }
  const config = valid(make('vue-vite', FULL))
  assert(store(config, null, storage))
  assert.deepEqual(load(storage), { config, project: null, waiting: null })
  data['khoaforge:generator'] = '{"schema":99}'
  assert.equal(load(storage), null)
  data['khoaforge:generator'] = '{oops'
  assert.equal(load(storage), null)
  assert.equal(store(config, null, { ...storage, setItem() { throw Error('full') } }), false)
})

test('switching the framework keeps what still applies', () => {
  const html = switchFramework(make('react-vite', { packageManager: 'yarn' }), 'html')
  assert.equal(html.packageManager, undefined)
  assert.deepEqual(codes(html), [])
  assert.deepEqual(codes(switchFramework(html, 'nextjs')), [])
})

// ----- ZIP -----
test('the archive opens in an independent reader', async (t) => {
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926)
  const result = await generateProject(make('react-vite', { ...FULL, description: 'Tiếng Việt' }))
  const dir = mkdtempSync(join(tmpdir(), 'khoaforge-zip-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const zip = join(dir, 'p.zip')
  writeFileSync(zip, buildZip(result.metadata.root, result.files))
  const python = ['python3', 'python'].find((name) => spawnSync(name, ['--version']).status === 0)
  if (!python) return t.skip('Python is not installed')
  const code = 'import json,sys,zipfile\nz=zipfile.ZipFile(sys.argv[1])\nassert z.testzip() is None\nprint(json.dumps({n:z.read(n).decode() for n in z.namelist()}))'
  const { stdout } = spawnSync(python, ['-I', '-c', code, zip], { encoding: 'utf8', maxBuffer: 1e8 })
  assert.deepEqual(JSON.parse(stdout), Object.fromEntries(result.files.map((f) => ['my-awesome-app/' + f.path, f.content])))
  assert.throws(() => buildZip('../x', []))
})

// ----- Content, languages, search engines, deployment -----
const PIXEL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
const landing = TEMPLATES['saas-landing']
const placeOf = (text: string) => String(slotsOf(landing).texts.findIndex((slot) => slot.value === text))
const button = (() => {
  const slots = slotsOf(landing)
  return String(slots.elements.findIndex((e) => /^(a|button)$/.test(e.tag)))
})()
const EDITED = (() => {
  let edits: Config['edits'] = {}
  edits = setText(edits, landing, 'en', placeOf('Ship'), 'Deliver <b>"now"</b> {x}')
  edits = setText(edits, landing, 'vi', placeOf('Ship'), 'Giao hàng')
  edits = setLink(edits, landing, button, 'page:1')
  return edits
})()
const CONTENT = {
  pages: [{ ...page('', 'Home', 'saas-landing'), description: 'The first page', translation: 'Trang chủ' }, { ...page('about', 'About', ['faq-stack']), translation: 'Giới thiệu' }],
  siteLanguages: ['en', 'vi'], siteUrl: 'https://example.com', edits: EDITED,
}

test('edited texts and links arrive in every framework, and markup in them stays text', async () => {
  for (const id of IDS) {
    const result = await generateProject(make(id, CONTENT))
    assert.deepEqual(codes(make(id, CONTENT)), [], id)
    const code = all(result)
    assert(code.includes('Deliver') && code.includes('Giao hàng'), id)
    assert(!code.includes('<b>"now"</b>'), id + ' keeps markup out')
    assert(/data-to="[^"]*about(\.html)?"/.test(code), id + ' links to the page')
    assertImports(result)
  }
})
test('changes can be taken back, and follow their pages', () => {
  const key = placeOf('Ship')
  assert.deepEqual(setText({}, landing, 'en', key, 'Ship'), {}, 'the original text is no change')
  const once = setText({}, landing, 'en', key, 'Send')
  assert.equal(currentText(once[landing.id], slotsOf(landing), 'en', key), 'Send')
  assert.deepEqual(setText(once, landing, 'en', key, null), {})
  const linked = setLink({}, landing, button, 'page:2')
  assert.equal(movePages(linked, (i) => i - 1)[landing.id].links![button], 'page:1')
  assert.deepEqual(movePages(linked, (i) => (i === 2 ? null : i)), {}, 'the link goes with its page')
  // Changes of a design that is different now would end up in the wrong places.
  assert.deepEqual(valid(make('html', { edits: { [landing.id]: { ...once[landing.id], sum: 'old' } } })).edits, {})
  assert.deepEqual(valid(make('html', { edits: { [landing.id]: { ...linked[landing.id], links: { [button]: 'javascript:alert(1)' } } } })).edits, {})
})
test('pictures become files, and an unknown one is left out', async () => {
  const slots = slotsOf(TEMPLATES['aurum-watch'])
  const area = slots.elements.findIndex((_, i) => pictureOf(slots, i) === i)
  const id = crc32(new TextEncoder().encode(PIXEL)).toString(16).padStart(8, '0')
  const watch = { pages: [page('', 'Home', 'aurum-watch')], images: { [id]: PIXEL }, favicon: id, shareImage: id, edits: setPicture({}, TEMPLATES['aurum-watch'], String(area), { id, alt: 'A watch' }) }
  for (const framework of IDS) {
    const result = await generateProject(make(framework, watch))
    const pictures = result.files.filter((f) => f.binary)
    assert(pictures.length >= 2, framework)
    assert(all(result).includes('A watch'), framework)
    // The archive holds the bytes of the picture and not its text.
    const zip = Buffer.from(buildZip('x', pictures))
    assert(zip.includes(Buffer.from(PIXEL.split(',')[1], 'base64')), framework)
  }
  assert.deepEqual(valid(make('html', { ...watch, images: {} })).edits, {})
  assert.equal(valid(make('html', { ...watch, images: { [id]: 'data:text/html;base64,PGI+' } })).favicon, '')
})
test('two languages bring a switch, and one language brings nothing', async () => {
  for (const id of IDS) {
    const two = all(await generateProject(make(id, CONTENT)))
    assert(two.includes('Tiếng Việt') && two.includes('Trang chủ'), id)
    const one = all(await generateProject(make(id, { ...CONTENT, siteLanguages: ['en'] })))
    assert(!one.includes('Tiếng Việt') && !one.includes('Giao hàng'), id)
  }
})
test('search engines find every page, once the address is known', async () => {
  for (const id of IDS) {
    const result = await generateProject(make(id, CONTENT))
    const find = (name: string) => result.files.find((f) => f.path.endsWith('/' + name) || f.path === name)
    const map = find('sitemap.xml')
    // Flutter keeps the address of a page after the #.
    assert.equal(map?.content.includes('https://example.com/about'), id !== 'flutter-web', id)
    assert(find('robots.txt')!.content.includes('Sitemap: https://example.com/sitemap.xml'), id)
    assert(all(result).includes('The first page'), id)
    const without = await generateProject(make(id, { ...CONTENT, siteUrl: '' }))
    assert(!without.files.some((f) => f.path.endsWith('sitemap.xml')) && without.files.some((f) => f.path.endsWith('robots.txt')), id)
  }
  assert(codes(make('html', { siteUrl: 'example' })).includes('url'))
})
test('deployment files belong to the chosen hosts', async () => {
  const hosts = { 'github-pages': '.github/workflows/pages.yml', vercel: 'vercel.json', netlify: 'netlify.toml' }
  for (const id of IDS)
    for (const [host, path] of Object.entries(hosts)) {
      if (!dependenciesOf(id).includes(host)) continue
      const result = await generateProject(make(id, { deps: [host] }))
      assert.deepEqual(paths(result).filter((p) => Object.values(hosts).includes(p)), [path], id)
      if (path.endsWith('.json')) JSON.parse(text(result, path))
    }
  assert(IDS.filter((id) => dependenciesOf(id).includes('github-pages')).length >= 9)
})
test('links and files bring content back', () => {
  const config = valid(make('react-vite', CONTENT))
  assert.deepEqual(valid(fromParams(toParams(config))!.config as Config), config)
  assert.deepEqual(fromFile(toFile('My site', config)), { title: 'My site', config })
  for (const broken of ['', '{}', '[]', 'null', '{"type":"khoaforge-project"}']) assert.equal(fromFile(broken), null, broken)
})
test('text of any kind does not break the scripts of an item', async () => {
  for (const item of [...Object.values(COMPONENTS), ...Object.values(TEMPLATES)]) {
    const slots = slotsOf(item)
    const texts = Object.fromEntries([...textKeys(slots), ...slots.phrases.map((_, i) => 's' + i)].map((key) => [key, `'"\`\${x}\\</script>{y} ${key}`]))
    const edited = applyEdits(item, { texts: { en: texts } }, { languages: ['en'], pageAddress: () => './', picture: () => '' })
    if (edited.js) assert.doesNotThrow(() => new Script(itemJs(edited, { classic: true })), item.id)
  }
})

// ----- One item on its own -----
test('every item comes on its own for every framework', async () => {
  for (const id of IDS)
    for (const name of ['holo-card', 'saas-landing', ...COMPONENT_IDS.filter((c) => !COMPONENTS[c].js).slice(0, 1)])
      for (const language of FRAMEWORKS[id].languages.length > 1 ? (['typescript', 'javascript'] as const) : (['typescript'] as const)) {
        const code = await generateItem(name, id, language)
        assertImports(code)
        assert(code.files.some((f) => f.path === code.main && f.path.includes(id === 'html' ? 'index.html' : '')), `${id} ${name}`)
        // Nothing of the project around it, and none of the page that it was generated with.
        assert(!code.files.some((f) => /package\.json|README|themes?\.css|app\.css|favicon/.test(f.path)), `${id} ${name}`)
        if (name !== 'saas-landing') assert(!all(code).includes('saas-landing') && !all(code).includes('SaasLanding'), `${id} ${name}`)
        assert(id === 'html' || code.usage, id)
      }
})
test('the registry has one entry for each design, as shadcn expects it', async () => {
  const base = await registryBase()
  const shared = new Set(base.files.map((f) => f.target))
  assert(shared.has('components/khoaforge/library/base.css'))
  for (const id of [...COMPONENT_IDS, ...TEMPLATE_IDS]) {
    const entry = await registryItem(id)
    assert.equal(entry.name, id)
    assert.deepEqual(entry.registryDependencies, ['https://khoskill.pages.dev/r/base.json'])
    const own = new Set(entry.files.map((f) => f.target))
    for (const file of entry.files) {
      assert(file.target.startsWith(`components/khoaforge/${id}/`) && file.content, file.target)
      for (const [, target] of file.content.matchAll(/(?:from |import )'(\.[^']+)'/g)) {
        const at = new URL(target, 'http://x/' + file.target).pathname.slice(1)
        assert(['', '.ts', '.tsx'].some((end) => own.has(at + end) || shared.has(at + end)), `${file.target} imports ${target}`)
      }
    }
  }
})
