import type { LibraryItem, Plan, PlanPage, Theme } from '../types.ts'
import { CATALOG, NGINX_IMAGE, SITE } from '../catalog/versions.ts'
import { baseCss, itemClass, itemCss, itemJs, pageJs, planBase } from '../core/library.ts'
import { entities } from '../core/markup.ts'
import { jsString, markdown, t, xml } from '../core/text.ts'
import { THEMES } from '../catalog/themes.ts'
import { htmlBadge } from './badge.ts'
import { EDIT_SCRIPT } from './preview-edit.ts'
import { contents, customise, describe, early, storageKey, themeScript } from './node.ts'
import { aboutOf, deployFiles, iconLink, label, metaTags, needsSite, publicFiles, siteJs, word } from './site.ts'
import { itemPictures, showcase, titleOf } from './library.ts'
import { svgOf } from './icons.ts'
import { appCss, badgesCss, block, ownThemesCss, styleFiles, themesCss, tokensCss } from './styles.ts'

export const element = (item: LibraryItem) => `<div class="${itemClass(item)}" data-item="${item.id}">\n${item.html}\n</div>`
const pageItems = (page: PlanPage) => (page.template ? [page.template] : page.blocks)
const pageBody = (page: PlanPage) => (page.template ? element(page.template) : `<main class="page-blocks">\n${page.blocks.map(element).join('\n')}\n</main>`)
const fileOf = (page: PlanPage) => `${page.path || 'index'}.html`
const siteNav = (plan: Plan, current?: PlanPage) =>
  `<nav class="app site-nav" aria-label="${word(plan, 'pages')}">\n  <ul>\n${plan.pages.map((page) => `    <li><a href="${xml(fileOf(page))}"${page === current ? ' aria-current="page"' : ''}>${plan.lingual ? page.names.map(([lang, name]) => `<span lang="${lang}">${entities(name)}</span>`).join('') : entities(page.name)}</a></li>`).join('\n')}\n  </ul>\n</nav>\n`
export const switcher = (plan: Plan) =>
  `<label class="app theme-switcher">${label(plan, 'theme')} <select class="input select" data-theme-select>${plan.themes
    .map((x) => `<option value="${x.id}"${x === plan.defaultTheme ? ' selected' : ''}>${x.name}</option>`)
    .join('')}</select></label>`
export const library = (plan: Plan, home = '<a href="index.html">Back to the page</a>') =>
  showcase(plan, { icon: svgOf, badge: htmlBadge, item: element, home })
export const START = t`
// Starts the script of every library item on this page.
document.querySelectorAll('[data-item]').forEach((element) => KhoSkill[element.dataset.item]?.(element));
`
export const switcherJs = (plan: Plan) => t`
const storageKey = ${jsString(storageKey(plan))};
const select = document.querySelector('[data-theme-select]');

// The inline script in the page has already applied the saved theme.
select.value = document.documentElement.dataset.theme ?? select.value;
select.addEventListener('change', () => {
  document.documentElement.dataset.theme = select.value;
  try {
    localStorage.setItem(storageKey, select.value);
  } catch {
    // Storage can be blocked. The theme still applies to this visit.
  }
});
`

export default function generate(plan: Plan) {
  const { config, add, multi, menu, has, pages, components, items } = plan
  const styles = styleFiles(plan).map(([path, css]) => ['css/' + path.split('/').pop(), css])
  for (const [path, css] of styles) add(path, css)
  add('css/library.css', planBase(plan))
  add('js/page.js', pageJs({ classic: true, lingual: plan.lingual }))
  add('js/start.js', START + (needsSite(plan) ? 'startSite();\n' : ''))
  if (needsSite(plan)) add('js/site.js', siteJs(plan, { classic: true }))
  publicFiles(plan, '')
  deployFiles(plan)
  for (const item of items) {
    add(`library/${item.id}.css`, itemCss(item, plan.shaped))
    if (item.js) add(`library/${item.id}.js`, itemJs(item, { classic: true }))
    itemPictures(plan, item, 'library')
  }
  if (multi) add('js/theme.js', switcherJs(plan))
  const page = (path: string, title: string, list: LibraryItem[], body: string, current?: PlanPage) =>
    // Joined without the indenting template tag, because white space can matter inside an item.
    add(path, `<!doctype html>
<html lang="${plan.lang}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="description" content="${xml(current ? aboutOf(plan, current) : describe(plan))}" />
    <title>${xml(title)}</title>
${current ? metaTags(plan, current).replace(/^/gm, '    ') + '\n' : ''}    ${iconLink(plan, '')}
${[...styles.map(([p]) => p), 'css/library.css', ...list.map((item: LibraryItem) => `library/${item.id}.css`)].map((p) => `    <link rel="stylesheet" href="${p}" />`).join('\n')}
${early(plan) ? `    <!-- Applies the saved ${multi ? 'theme' : 'language'} before the first paint. -->\n    <script>\n      ${themeScript(plan)}\n    </script>\n` : ''}${multi ? '    <script src="js/theme.js" defer></script>\n' : ''}${['js/page.js', ...(needsSite(plan) ? ['js/site.js'] : []), ...list.filter((item: LibraryItem) => item.js).map((item: LibraryItem) => `library/${item.id}.js`), 'js/start.js'].map((p) => `    <script src="${p}" defer></script>`).join('\n')}
  </head>
  <body>
${body}
${menu ? siteNav(plan, current) : ''}${multi ? switcher(plan) + '\n' : ''}  </body>
</html>
`)
  for (const p of pages) page(fileOf(p), titleOf(plan, p), pageItems(p), pageBody(p), p)
  if (plan.showcase) page('library.html', 'Library', components, library(plan))
  add('.gitignore', '.DS_Store\n.idea/\n.vscode/\n*.log\n')
  if (has('docker')) {
    add('.dockerignore', '.git\nREADME.md\nDockerfile\nnginx.conf\n')
    add('Dockerfile', `FROM ${NGINX_IMAGE}\nCOPY nginx.conf /etc/nginx/conf.d/default.conf\nCOPY . /usr/share/nginx/html\nEXPOSE 80\n`)
    add('nginx.conf', 'server {\n  listen 80;\n  root /usr/share/nginx/html;\n\n  location / {\n    add_header Cache-Control "no-cache";\n    try_files $uri $uri/ =404;\n  }\n}\n')
  }
  add('README.md', t`
# ${markdown(config.name)}

${markdown(describe(plan))}

${config.author && `Version ${config.projectVersion} by ${markdown(config.author)}`}

${contents(plan)}

## Getting started

Open \`index.html\` in a browser. There is nothing to install or build. Upload the folder to any static host to publish it.

## Structure

${pages.map((p) => `- \`${fileOf(p)}\`: ${p.template ? `the ${p.template.name} template` : 'a page made of ' + p.blocks.map((c) => c.name).join(', ')}`).join('\n')}
${plan.showcase && '- `library.html`: the selected components, icons and badges'}
- \`library/\`: the styles and script of each library item
- \`css/\`: sizes, colours and shared styles
- \`js/\`: the runtime of the library items${multi && ' and the theme switcher'}

${customise(plan, { navigation: 'Each page is an HTML file, and each file holds the menu.', page: '`library.html`', themes: 'css/themes.css', item: 'library', register: 'an `<option>` and the ID in the theme script of each page', icon: 'Copy the <svg class="icon"> of ID from library.html', badge: 'Copy the <span class="badge"> of ID from library.html' })}

${has('docker') && `## Docker\n\n\`\`\`sh\ndocker build -t ${config.name} .\ndocker run --rm -p 8080:80 ${config.name}\n\`\`\`\n\nThen open <http://localhost:8080>.`}

Generated with [KhoSkill Generator](${SITE}generator/), catalog ${CATALOG.version}.
`)
}

// ----- Live preview -----
// Documents for sandboxed frames. They hold every theme, so another theme is one message away.
const ALL_THEMES = themesCss({ themes: THEMES, defaultTheme: THEMES[0], multi: true })
const script = (code: string) => `<script>${code.replaceAll('</script', '<\\/script').replaceAll('<!--', '<\\!--')}</script>`
const frame = ({ title, themeId, css, own, body, js, lang = 'en', pictures = '' }: Record<'title' | 'themeId' | 'css' | 'own' | 'body' | 'js', string> & { lang?: string; pictures?: string }) => `<!doctype html>
<html lang="${lang}" data-theme="${themeId}">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; base-uri 'none'; form-action 'none'" />
<title>${entities(title)}</title>
<style>${css}</style>
<style id="own-themes">${own}</style>
${pictures && `<style>${pictures}</style>\n`}</head>
<body>
${body}
${js}
</body>
</html>`
const scripts = (items: LibraryItem[]) => [pageJs({ classic: true }), ...items.filter((i) => i.js).map((i) => itemJs(i, { classic: true })), START].map(script).join('\n')

export function previewDocument(plan: Plan, { themeId = plan.defaultTheme.id, page = 0, extra = '', edit = false }: { themeId?: string; page?: number | 'library'; extra?: string; edit?: boolean } = {}) {
  const current = page === 'library' ? undefined : (plan.pages[page] ?? plan.home)
  const list = current ? pageItems(current) : plan.components
  return frame({
    title: plan.config.name,
    themeId,
    css: [tokensCss({ ...plan, shaped: true }), ALL_THEMES, appCss({ ...plan, showcase: true }), badgesCss(), baseCss(list, { shaped: true, blocks: current?.blocks }), ...list.map((item) => itemCss(item, true))].join('\n'),
    own: ownThemesCss(plan.config.customThemes),
    lang: plan.lang,
    pictures: [...new Set(list.flatMap((item) => item.pictures ?? []))].map((id) => `:root{--picture-${id}:url('${plan.config.images[id]}')}`).join('\n'),
    body: (current ? pageBody(current) : library(plan, '')) + (plan.menu ? siteNav(plan, current) : '') + (plan.multi ? switcher(plan) : ''),
    js: (edit ? script(EDIT_SCRIPT) : '') + scripts(list) + (plan.linked ? script(siteJs(plan, { classic: true, preview: true }) + "startSite((path) => parent.postMessage({ previewPath: path }, '*'));") : '') + script(PREVIEW_SCRIPT) + extra,
  })
}
export const itemDocument = (item: LibraryItem, theme: Theme, { extra = '' } = {}) =>
  frame({
    title: item.name, themeId: theme.id,
    css: [ALL_THEMES, 'body{margin:0;background:var(--canvas)}', baseCss([item], { shaped: true }), itemCss(item, true)].join('\n'),
    own: theme.font ? block(theme, `[data-theme='${theme.id}']`) : '',
    body: element(item), js: scripts([item]) + script(PREVIEW_SCRIPT) + extra,
  })
const PREVIEW_SCRIPT = `{
const root = document.documentElement;
const select = document.querySelector('[data-theme-select]');
const show = (theme) => {
  root.dataset.theme = theme;
  if (select?.querySelector('[value="' + theme + '"]')) select.value = theme;
};
show(root.dataset.theme);
addEventListener('message', (event) => {
  if (event.source !== parent) return;
  if (typeof event.data?.ownThemes === 'string') document.getElementById('own-themes').textContent = event.data.ownThemes;
  if (typeof event.data?.previewTheme === 'string') show(event.data.previewTheme);
});
select?.addEventListener('change', () => {
  show(select.value);
  parent.postMessage({ previewTheme: select.value }, '*');
});
// A link such as #pricing would load the outer page inside this frame.
addEventListener('click', (event) => {
  const link = event.target.closest?.('a[href]');
  if (!link) return;
  event.preventDefault();
  if (/^[a-z]+:/i.test(link.getAttribute('href'))) return parent.postMessage({ previewLink: link.href }, '*');
  const menu = link.closest('.site-nav');
  if (menu) return parent.postMessage({ previewPage: [...menu.querySelectorAll('a')].indexOf(link) }, '*');
  const id = link.getAttribute('href').slice(1);
  if (id) document.getElementById(id)?.scrollIntoView();
});
}`
