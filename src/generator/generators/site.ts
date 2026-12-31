// What a whole site needs next to its pages: links inside items, two languages, search engines,
// the favicon, and the files that hosts read.
import type { Plan, PlanPage, SiteLanguage } from '../types.ts'
import { ACTIONS, DOTNET, FLUTTER, PACKAGE_MANAGERS } from '../catalog/versions.ts'
import { json, jsString, t, xml } from '../core/text.ts'
import { titleOf } from './library.ts'

// ----- Languages -----
const WORDS = {
  en: { theme: 'Theme', pages: 'Pages', missing: 'Page not found', back: 'Back to the page' },
  vi: { theme: 'Giao diện', pages: 'Các trang', missing: 'Không tìm thấy trang', back: 'Về trang chủ' },
}
export const LANGUAGE_NAMES: Record<SiteLanguage, string> = { en: 'English', vi: 'Tiếng Việt' }
export const word = (plan: Plan, key: keyof (typeof WORDS)['en']) => WORDS[plan.lang][key]
// With two languages both words are there, and the styles show the right one.
export const label = (plan: Plan, key: keyof (typeof WORDS)['en']) =>
  plan.lingual ? plan.config.siteLanguages.map((lang) => `<span lang="${lang}">${WORDS[lang][key]}</span>`).join('') : word(plan, key)
export const languageKey = ({ config }: Plan) => config.name + '-language'
export const otherLanguage = ({ config }: Plan) => config.siteLanguages[1]
const otherTitle = ({ config }: Plan, page: PlanPage) => (page.path ? `${page.names[1][1]} · ${config.name}` : config.name)

// ----- Links and the language button -----
export const needsSite = ({ linked, lingual }: Plan) => linked || lingual
// `framed` is for items that a project shows in a frame.
export function siteJs(plan: Plan, { classic = false, framed = false, preview = false } = {}) {
  const { linked, lingual, items, config, pages } = plan
  const made = Object.fromEntries(items.filter((item) => item.madeLinks).map((item) => [item.id, item.madeLinks]))
  const hasMade = Object.keys(made).length > 0
  const other = otherLanguage(plan)
  const titles = Object.fromEntries(lingual ? pages.map((page) => [titleOf(plan, page), otherTitle(plan, page)]).filter(([a, b]) => a !== b) : [])
  const button = lingual && !framed
  return t`
${hasMade && `// Links of buttons that a script creates, by their text.
const madeLinks = ${JSON.stringify(made, null, 2)};
`}
${button && `// The titles of the pages in the other language.
const titles = ${JSON.stringify(titles, null, 2)};
`}

${linked && `const outside = (address) => /^[a-z]+:/i.test(address);
`}
${linked && hasMade && `function madeAddress(target) {
  const control = target.closest('.kf a, .kf button');
  const id = Object.keys(madeLinks).find((name) => control?.closest('.kf-' + name));
  if (!id) return undefined;
  const walker = document.createTreeWalker(control, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const address = madeLinks[id][walker.currentNode.nodeValue.trim()];
    if (address) return address;
  }
  return undefined;
}
`}
/**
 * ${linked ? 'Opens the pages that buttons and links inside library items lead to. `open` gets the path of a page.' : 'Lets visitors switch the language. The browser remembers the choice.'}
 *
 * @param {(path: string, address: string) => unknown} [open]
 * @returns {() => void}
 */
${!classic && 'export '}function startSite(${linked ? 'open' : '_open'}) {
  const controller = new AbortController();
  ${linked && `function follow(event) {
  const { target } = event;
  if (!(target instanceof Element)) return;
  const link = target.closest('.kf [data-to]');
  // A checkbox or a button inside a larger link keeps its own job.
  const control = target.closest('a, button, input, select, textarea, label, summary');
  if (link && control && control !== link && link.contains(control)) return;
  const address = link ? link.getAttribute('data-to') : ${hasMade ? 'madeAddress(target)' : 'null'};
  if (!address) return;
  if (event.type === 'keydown') {
    // Links and buttons turn this key into a click by themselves.
    if (event.key !== 'Enter' || target.closest('a, button')) return;
  } else if (link?.matches('a') && (event.ctrlKey || event.metaKey || event.shiftKey)) return;
  // The script of the item must not react as well.
  event.preventDefault();
  event.stopPropagation();
  const { href } = new URL(address, document.baseURI);
  if (open && !outside(address)) open('/' + address.replace(/^\\.\\//, ''), href);
  else ${preview ? "parent.postMessage({ previewLink: href }, '*')" : framed ? 'window.parent.location.assign(href)' : 'window.location.assign(href)'};
}
document.addEventListener('click', follow, { capture: true, signal: controller.signal });
document.addEventListener('keydown', follow, { capture: true, signal: controller.signal });`}
  ${button && `const other = document.documentElement.lang === '${other}' ? ${jsString(plan.lang)} : '${other}';
const button = document.createElement('button');
button.type = 'button';
button.className = 'app language-switcher';
button.lang = other;
button.textContent = ${JSON.stringify(Object.fromEntries(config.siteLanguages.map((l) => [l, LANGUAGE_NAMES[l]]))).replaceAll('"', "'")}[other];
button.addEventListener('click', () => {
  try {
    localStorage.setItem('${languageKey(plan)}', other);
  } catch {
    // Storage can be blocked. The language then stays as it is.
  }
  location.reload();
});
document.body.append(button);

// The pages set their titles in the main language.
const translate = () => {
  const title = titles[document.title];
  if (title && other !== '${other}') document.title = title;
};
const observer = new MutationObserver(translate);
observer.observe(document.head, { childList: true, subtree: true, characterData: true });
translate();`}
  return () => {
    controller.abort();
    ${button && 'observer.disconnect();\nbutton.remove();'}
  };
}
`
}

// ----- Search engines and link previews -----
const EXTENSIONS: Record<string, string> = { webp: 'webp', png: 'png', jpeg: 'jpg' }
export function pictureFile({ images }: Plan['config'], id: string, name = id) {
  const [, type, content] = images[id].match(/^data:image\/(\w+);base64,(.*)$/)!
  return { path: `${name}.${EXTENSIONS[type]}`, type: 'image/' + type, content }
}
export const faviconOf = ({ config }: Plan) => (config.favicon ? pictureFile(config, config.favicon, 'favicon') : { path: 'favicon.svg', type: 'image/svg+xml', content: '' })
// The first letter of the project on the accent colour of its theme.
function letterIcon({ config, defaultTheme: { colors } }: Plan) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="${colors.accent}"/><text x="16" y="22.5" font-family="system-ui, sans-serif" font-size="19" font-weight="700" text-anchor="middle" fill="${colors['on-accent']}">${config.name[0].toUpperCase()}</text></svg>\n`
}
export const iconLink = (plan: Plan, base = '/') => {
  const { path, type } = faviconOf(plan)
  return `<link rel="icon" type="${type}" href="${base}${path}" />`
}
export const describePlan = (plan: Plan) => plan.config.description || 'A project generated with KhoSkill Generator.'
export const aboutOf = (plan: Plan, page: PlanPage) => page.description || describePlan(plan)
export const addressOf = ({ config }: Plan, page: PlanPage) => `${config.siteUrl}/${page.path}${page.path && config.framework === 'html' ? '.html' : ''}`
export const shareUrl = ({ config }: Plan) => (config.shareImage && config.siteUrl ? `${config.siteUrl}/${pictureFile(config, config.shareImage, 'share').path}` : '')
// Everything about a page that link previews read, as [attribute, name, content].
export function metaOf(plan: Plan, page: PlanPage): [string, string, string][] {
  const image = shareUrl(plan)
  return [
    ['property', 'og:type', 'website'],
    ['property', 'og:title', titleOf(plan, page)],
    ['property', 'og:description', aboutOf(plan, page)],
    ...(plan.config.siteUrl ? [['property', 'og:url', addressOf(plan, page)] as [string, string, string]] : []),
    ...(image ? [['property', 'og:image', image], ['name', 'twitter:card', 'summary_large_image']] as [string, string, string][] : []),
  ]
}
export const metaTags = (plan: Plan, page: PlanPage) => metaOf(plan, page).map(([kind, name, content]) => `<meta ${kind}="${name}" content="${xml(content)}" />`).join('\n')

// Files for the root of the site. `folder` is where the framework takes them from.
export function publicFiles(plan: Plan, folder: string) {
  const { add, config, pages } = plan
  const icon = faviconOf(plan)
  add(folder + icon.path, icon.content || letterIcon(plan), { binary: !!icon.content })
  if (config.shareImage) {
    const { path, content } = pictureFile(config, config.shareImage, 'share')
    add(folder + path, content, { binary: true })
  }
  add(folder + 'robots.txt', `User-agent: *\nAllow: /\n${config.siteUrl ? `\nSitemap: ${config.siteUrl}/sitemap.xml\n` : ''}`)
  // Flutter keeps the address of a page after the #, which search engines leave out.
  const listed = config.framework === 'flutter-web' ? pages.slice(0, 1) : pages
  if (config.siteUrl)
    add(folder + 'sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${listed.map((page) => `  <url><loc>${xml(addressOf(plan, page))}</loc></url>`).join('\n')}\n</urlset>\n`)
}

// ----- Hosts -----
interface Host {
  // The folder with the built site.
  folder: string
  // Unknown addresses load the first page, which then finds the right one.
  single?: boolean
  // How to build below a folder. $BASE_PATH is /name-of-the-repository, or empty.
  build?: string
  setup?: string
  preset?: string
}
function hostOf({ config, menu, pages }: Plan): Host {
  const pm = config.packageManager
  const run = (script: string) => (pm === 'npm' ? 'npm run ' + script : pm + ' ' + script)
  const copies = (folder: string) => (menu ? pages.slice(1).map((page) => `cp ${folder}/index.html ${folder}/${page.path}.html`) : []).concat(`cp ${folder}/index.html ${folder}/404.html`).join('\n')
  switch (config.framework) {
    case 'nextjs': return { folder: 'out', preset: 'nextjs', build: run('build') }
    case 'nuxt': return { folder: '.output/public', preset: 'nuxtjs', build: `NUXT_APP_BASE_URL="$BASE_PATH/" ${run('generate')}` }
    case 'angular': return { folder: 'dist/browser', single: true, build: `${run('build')}${pm === 'npm' ? ' --' : ''} --base-href "$BASE_PATH/"\n${copies('dist/browser')}` }
    case 'sveltekit': return { folder: 'build', build: run('build') }
    case 'astro': return { folder: 'dist', build: run('build') }
    case 'html': return { folder: '.' }
    case 'blazor': return { folder: 'publish/wwwroot', build: `dotnet publish --configuration Release --output publish\nsed -i "s#<base href=\\"/\\" />#<base href=\\"$BASE_PATH/\\" />#" publish/wwwroot/index.html\n${copies('publish/wwwroot')}`, setup: `- uses: ${ACTIONS.dotnet}\n  with:\n    dotnet-version: ${DOTNET.sdk}.x` }
    case 'flutter-web': return { folder: 'build/web', build: 'flutter pub get\nflutter build web --base-href "$BASE_PATH/"', setup: `- uses: ${ACTIONS.flutter}\n  with:\n    flutter-version: ${FLUTTER.version}` }
    default: return { folder: 'dist', single: true, build: `${run('build')}\ncp dist/index.html dist/404.html` }
  }
}
export function deployFiles(plan: Plan) {
  const { has, add, config } = plan
  const pm = config.packageManager
  const host = hostOf(plan)
  const build = pm && (pm === 'npm' ? 'npm run build' : pm + ' build')
  if (has('github-pages'))
    add('.github/workflows/pages.yml', t`
name: Deploy to GitHub Pages

# Choose "GitHub Actions" once under Settings, Pages, Source.
on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: false

jobs:
  deploy:
    runs-on: ubuntu-latest
    timeout-minutes: 20
    environment:
      name: github-pages
      url: \${{ steps.deployment.outputs.page_url }}
    steps:
      - uses: ${ACTIONS.checkout}
      - uses: ${ACTIONS.configurePages}
        id: pages
      ${pm === 'pnpm' && `- uses: ${ACTIONS.pnpm}\n  with:\n    version: ${PACKAGE_MANAGERS.pnpm}`}
      ${pm && `- uses: ${ACTIONS.node}\n  with:\n    node-version: 24`}
      ${pm === 'yarn' && `- run: npm install --global yarn@${PACKAGE_MANAGERS.yarn}`}
      ${pm && `- run: ${pm} install`}
      ${host.setup}
      ${host.build && `# The site is served below the name of the repository.\n- run: |\n    ${host.build.replaceAll('\n', '\n    ')}\n  env:\n    BASE_PATH: \${{ steps.pages.outputs.base_path }}`}
      - uses: ${ACTIONS.uploadPages}
        with:
          path: ${host.folder}
      - uses: ${ACTIONS.deployPages}
        id: deployment
`)
  if (has('vercel'))
    add('vercel.json', json({
      $schema: 'https://openapi.vercel.sh/vercel.json',
      ...(host.preset
        ? { framework: host.preset }
        : { framework: null, buildCommand: build ?? '', outputDirectory: host.folder, cleanUrls: true, ...(host.single && { rewrites: [{ source: '/(.*)', destination: '/index.html' }] }) }),
      ...(pm ? { installCommand: pm + ' install' } : { installCommand: '' }),
    }))
  if (has('netlify'))
    add('netlify.toml', t`
[build]
${build && `command = "${build}"`}
publish = "${{ nextjs: '.next', nuxt: 'dist' }[config.framework as string] ?? host.folder}"
${pm && `
[build.environment]
NODE_VERSION = "24"`}
${host.single && `
# Addresses without a file of their own load the app.
[[redirects]]
from = "/*"
to = "/index.html"
status = 200`}
`)
}
export const deployText = (plan: Plan) => {
  const { has, config } = plan
  const parts = [
    has('github-pages') && '- **GitHub Pages**: push to `main`. Under Settings, Pages, choose **GitHub Actions** as the source once. `.github/workflows/pages.yml` does the rest, also below `/name-of-the-repository/`.',
    has('vercel') && '- **Vercel**: import the repository. `vercel.json` holds the settings.',
    has('netlify') && '- **Netlify**: import the repository. `netlify.toml` holds the settings.',
  ].filter(Boolean)
  return t`
${parts.length > 0 && `## Publishing\n\n${parts.join('\n')}`}

${config.siteUrl ? `\`sitemap.xml\`, \`robots.txt\` and the link previews use <${config.siteUrl}>. Change it there when the site moves.` : parts.length > 0 && 'There is no `sitemap.xml` yet, because it needs the address of the site.'}
`.trimEnd()
}
export const contentText = (plan: Plan) => t`
${plan.linked && `## Links inside items\n\nA button with \`data-to\` opens that page. \`library/site.js\` listens for the clicks.`}

${plan.lingual && `## Languages\n\nThe markup is written in ${LANGUAGE_NAMES[plan.lang]}. The texts in ${LANGUAGE_NAMES[otherLanguage(plan)]} are next to the script of each item, in \`words\`. Visitors switch with the button in the corner, and the browser remembers the choice.`}
`.trimEnd()
