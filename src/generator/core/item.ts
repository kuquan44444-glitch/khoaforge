// One library item as code for a project that exists already. It comes from the generator of the
// framework, so it is the same code that a generated project has.
import { COMPONENTS, TEMPLATE_IDS, TEMPLATES } from '../catalog/library.ts'
import { SITE } from '../catalog/versions.ts'
import { themeOf } from '../catalog/themes.ts'
import { element } from '../generators/html.ts'
import { block } from '../generators/styles.ts'
import type { FrameworkId, Language, LibraryItem, ProjectFile } from '../types.ts'
import { generateProject } from './generate.ts'
import { LICENSE_FILE, licenseNote } from './license.ts'
import { baseCss } from './library.ts'
import { defaultConfig, switchFramework } from './validate.ts'
import { VirtualFS } from './vfs.ts'
import { buildZip } from './zip.ts'

export const findItem = (id: string): LibraryItem | undefined => COMPONENTS[id] ?? TEMPLATES[id]

// Rules without any weight, so that everything a design says itself comes before them.
const UNDO = `/* Takes back what a CSS reset such as Tailwind's changes, because the designs build on the defaults of
   the browser. */
:where(.kf :not(svg, svg *)),
:where(.kf :not(svg, svg *))::before,
:where(.kf :not(svg, svg *))::after {
  padding: revert;
  border: revert;
  border-radius: revert;
  background-color: revert;
  color: revert;
  font: revert;
  letter-spacing: revert;
  text-decoration: revert;
  list-style: revert;
  opacity: revert;
  resize: revert;
  vertical-align: revert;
  border-collapse: revert;
  text-indent: revert;
}
:where(.kf :is(sub, sup)) {
  position: revert;
  inset: revert;
}
:where(.kf :is(img, svg, video, canvas):not(svg *)) {
  display: revert;
  max-width: revert;
  vertical-align: revert;
}
`
const palette = (id: string, selector: string) => block(themeOf(id), selector)
// The same file for every item, so that a second one only adds its own files.
export const standaloneCss = () => `/* The colours of the items. Change them to the ones of your project. */
${palette('light', ':where(.kf)')}${palette('dark', ":where(.dark, [data-theme='dark']) :where(.kf)")}
${UNDO}
/* A component is as high as its content. */
:where(.kf-component) {
  --view-height: 36rem;
  --item-height: 0px;
}

${baseCss([], { utilities: true })}`
// A background is drawn behind its content, so it needs a height of its own.
const ownHeight = (item: LibraryItem) => (item.kind === 'component' && item.category === 'Background' ? `:where(.kf-${item.id}) {\n  --item-height: var(--view-height);\n}\n` : '')

// ----- Files -----
const BASE = /(^|\/)(library\/base|css\/library)\.css$/
// Folders that hold library items and what they share, in every framework.
const OWN = /^(src\/(library|components|templates)\/|Library\/|wwwroot\/(library|components|templates)\/|src\/main\/(java\/site\/library|resources\/(site\/library|META-INF\/resources\/(library|components|templates)))\/|lib\/library_item\.dart$|web\/(library|components|templates)\/|library\/|css\/library\.css$|js\/(page|start)\.js$)/
// Designs are written in plain JavaScript. As .ts files they also work where JavaScript is not allowed.
const UNCHECKED = '/* eslint-disable */\n// @ts-nocheck\n'
function toTypeScript({ path, content, ...file }: ProjectFile): ProjectFile {
  const text = content.replace(/(from '[^']*(?:\.behavior|library\/page))\.js'/g, "$1'")
  if (!/\.js$/.test(path)) return { path, content: text, ...file }
  return { path: path.replace(/\.js$/, '.ts'), content: UNCHECKED + text.replace('export const mount = (element) =>', 'export const mount = (element: any): (() => void) =>'), ...file, language: 'typescript' }
}
const NPM = /^(react-vite|vue-vite|svelte-vite|nextjs|angular|nuxt|sveltekit|astro)$/

export interface ItemCode {
  files: ProjectFile[]
  // The file that matters most.
  main: string
  // How a page uses the item.
  usage: string
  // What the project needs besides the files, by its key in the texts of the page.
  notes: string[]
}
export async function generateItem(id: string, framework: FrameworkId, language: Language = 'typescript'): Promise<ItemCode> {
  const item = findItem(id)
  if (!item) throw Error('Unknown item: ' + id)
  const start = defaultConfig()
  // Every project needs a page. A component is an extra of a page that is left out here.
  const other = TEMPLATE_IDS.find((template) => template !== id)!
  const config = switchFramework({
    ...start,
    language,
    pages: [{ ...start.pages[0], templateId: item.kind === 'template' ? id : other, blocks: [] }],
    selectedComponents: item.kind === 'component' ? [id] : [],
    selectedIcons: [],
    selectedBadges: [],
    themeIds: [start.defaultThemeId],
    deps: [],
  }, framework)
  const { files } = await generateProject(config)
  const foreign = new RegExp(`(^|/)(${other}|${TEMPLATES[other].component})([./]|$)`)
  const vfs = new VirtualFS()
  const typed = NPM.test(framework) && config.language === 'typescript'
  const ownCss = new RegExp(`(^|/)${id}\\.css$`)
  for (const file of files) {
    if (!OWN.test(file.path) || (item.kind === 'component' && foreign.test(file.path)) || (!item.js && /(^|\/)(page|start|interop)\.js$/.test(file.path))) continue
    const { path } = file
    let { content } = file
    if (BASE.test(path)) content = standaloneCss()
    else if (ownCss.test(path)) content += ownHeight(item)
    // The page of a Flutter frame reads the colours from base.css instead.
    else if (path.endsWith('index.html')) content = content.replace(/ *<link rel="stylesheet" href="[^"]*css\/(tokens|themes|app)\.css" \/>\n/g, '').replace('  </head>', '    <style>\n      body {\n        margin: 0;\n      }\n    </style>\n  </head>')
    const next = typed ? toTypeScript({ ...file, path, content }) : { ...file, path, content }
    vfs.add(next.path, next.content)
  }
  vfs.add(LICENSE_FILE, licenseNote)
  const sheets = files.length ? [`library/base.css`, `${item.kind}s/${id}/${id}.css`] : []
  if (framework === 'html') {
    vfs.add('index.html', `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${item.name.replace(/[<&]/g, '')}</title>
    <link rel="stylesheet" href="css/library.css" />
    <link rel="stylesheet" href="library/${id}.css" />${item.js && `
    <script src="js/page.js" defer></script>
    <script src="library/${id}.js" defer></script>
    <script src="js/start.js" defer></script>`}
  </head>
  <body>
${element(item)}
  </body>
</html>
`)
  }
  const list = vfs.list()
  const { usage, main, notes = [] } = USAGE[framework](item, sheets)
  const found = list.find((file) => file.path.split('/').at(-1) === main) ?? list[0]
  return { files: list, main: found.path, usage, notes }
}

// ----- Usage -----
const folder = (item: LibraryItem) => `./${item.kind}s/${item.id}/${item.component}`
type Usage = (item: LibraryItem, sheets: string[]) => { usage: string; main: string; notes?: string[] }
const named = (extension: string): Usage => (item) => ({ usage: `import { ${item.component} } from '${folder(item)}';\n\n<${item.component} />`, main: item.component + extension })
const single = (extension: string, around = (line: string) => line): Usage => (item) => ({
  usage: `${around(`import ${item.component} from '${folder(item)}${extension}';`)}\n\n<${item.component} />`,
  main: item.component + extension,
})
const script = (line: string) => `<script setup lang="ts">\n${line}\n</script>`
const svelte = (line: string) => `<script lang="ts">\n  ${line}\n</script>`
const links = (sheets: string[]) => sheets.map((path) => `<link rel="stylesheet" href="${path}" />`).join('\n')
const USAGE: Record<FrameworkId, Usage> = {
  'react-vite': named('.tsx'),
  nextjs: named('.tsx'),
  'vue-vite': single('.vue', script),
  nuxt: single('.vue', script),
  'svelte-vite': single('.svelte', svelte),
  sveltekit: single('.svelte', svelte),
  astro: single('.astro', (line) => `---\n${line}\n---`),
  angular: (item) => ({
    usage: `import { ${item.component} } from '${folder(item)}';\n\n@Component({\n  imports: [${item.component}],\n  template: '<app-${item.id} />',\n})`,
    main: item.component + '.ts',
  }),
  blazor: (item, sheets) => ({ usage: `@* wwwroot/index.html *@\n${links(sheets)}\n\n@* Your page *@\n@using Site.Library\n\n<${item.component} />`, main: item.component + '.razor', notes: ['namespace'] }),
  vaadin: (item, sheets) => ({ usage: `${sheets.map((path) => `@StyleSheet("${path}")`).join('\n')}\npublic class MainView extends Div {\n    public MainView() {\n        add(new ${item.component}());\n    }\n}`, main: item.component + '.java', notes: ['package'] }),
  'flutter-web': (item) => ({ usage: `const SizedBox(\n  height: 480,\n  child: LibraryItem(path: '${item.kind}s/${item.id}/index.html', name: '${item.name.replace(/['\\$]/g, '\\$&')}'),\n)`, main: 'index.html', notes: ['pubWeb'] }),
  html: () => ({ usage: '', main: 'index.html' }),
}

export const zipItem = (id: string, { files }: ItemCode) => new Blob([buildZip(id, files)], { type: 'application/zip' })

// ----- shadcn -----
// Entries for the shadcn command line, which copies files into a React project.
// https://ui.shadcn.com/docs/registry/registry-item-json
interface RegistryItem {
  $schema: string
  name: string
  type: 'registry:block' | 'registry:lib'
  title: string
  description: string
  author: string
  docs?: string
  registryDependencies?: string[]
  files: { path: string; type: 'registry:file'; target: string; content: string }[]
}
const FOLDER = 'components/khoaforge/'
const address = (name: string) => `${SITE}r/${name}.json`
const about = { $schema: 'https://ui.shadcn.com/schema/registry-item.json', author: 'KhoaForge (MIT)' }
// Everything lies in one folder: the shared files, and one folder for each item.
const place = (path: string) => path.replace(/^src\/library\//, 'library/').replace(/^src\/(components|templates)\//, '')
const toEntry = ({ path, content }: ProjectFile) => {
  const at = place(path)
  return { path: 'registry/khoaforge/' + at, type: 'registry:file' as const, target: FOLDER + at, content: content.replaceAll("'../../library/", "'../library/") }
}
export const BASE_NAME = 'base'
export async function registryItem(id: string): Promise<RegistryItem> {
  const item = findItem(id)!
  const { files } = await generateItem(id, 'nextjs')
  return {
    ...about,
    name: id,
    type: 'registry:block',
    title: item.name,
    description: `${item.name} (${item.category}) from the KhoSkill library.`,
    docs: `import { ${item.component} } from '@/${FOLDER}${id}/${item.component}'`,
    registryDependencies: [address(BASE_NAME)],
    files: files.filter(({ path }) => !path.startsWith('src/library/') && path !== LICENSE_FILE).map(toEntry),
  }
}
// What all items share. An item with a script needs every one of these files.
export async function registryBase(): Promise<RegistryItem> {
  const scripted = Object.values(COMPONENTS).find((item) => item.js)!
  const { files } = await generateItem(scripted.id, 'nextjs')
  return {
    ...about,
    name: BASE_NAME,
    type: 'registry:lib',
    title: 'KhoSkill base',
    description: 'The colours, the defaults and the small runtime that KhoSkill items share.',
    files: files.filter(({ path }) => path.startsWith('src/library/') || path === LICENSE_FILE).map(toEntry),
  }
}
