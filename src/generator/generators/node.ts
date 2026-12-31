// Files shared by every npm-based project: manifest, README, tooling, CI and Docker.
import type { Falsy, FrameworkId, Package, Paths, Plan, PlanPage, StructureEntry } from '../types.ts'
import { ACTIONS, CATALOG, NGINX_IMAGE, PACKAGE_MANAGERS, SITE } from '../catalog/versions.ts'
import { DEPENDENCIES, EXAMPLES } from '../catalog/dependencies.ts'
import { FRAMEWORKS } from '../catalog/frameworks.ts'
import { json, jsString, markdown, t, xml } from '../core/text.ts'
import { markOf } from './library.ts'
import { aboutOf, contentText, deployText, describePlan, iconLink, languageKey, metaTags, publicFiles } from './site.ts'
import { itemDir } from './styles.ts'

export const manager = (plan: Plan) => {
  const pm = plan.config.packageManager ?? 'npm'
  return {
    name: pm,
    install: pm + ' install',
    run: (script: string) => (pm === 'npm' ? 'npm run ' + script : pm + ' ' + script),
    exec: (command: string) => (pm === 'npm' ? 'npx ' : pm + ' exec ') + (pm === 'yarn' ? '-- ' : '') + command,
  }
}
export const hasExamples = (plan: Plan) => plan.has(...EXAMPLES)

const list = (packages: Package[]) => Object.fromEntries(packages.map(({ name, version }) => [name, version]))
export function packageJson(plan: Plan, scripts: Record<string, string>) {
  const { config, has } = plan
  plan.scripts = {
    ...scripts,
    ...(has('vitest') && { test: plan.testCommand || 'vitest run' }),
    ...(has('playwright') && { 'test:e2e': 'playwright test' }),
    ...(has('eslint') && { lint: 'eslint .' }),
    ...(has('prettier') && { format: 'prettier --write .' }),
  }
  plan.add('package.json', json({
    name: config.name,
    version: config.projectVersion,
    ...(config.description && { description: config.description }),
    ...(config.author && { author: config.author }),
    private: true,
    type: 'module',
    engines: { node: CATALOG.node },
    scripts: plan.scripts,
    ...(plan.packages.prod.length && { dependencies: list(plan.packages.prod) }),
    ...(plan.packages.dev.length && { devDependencies: list(plan.packages.dev) }),
  }))
}

export { describePlan as describe }
// Name and description live in one module. No other source file contains them.
export function projectModule(plan: Plan) {
  const value = jsString(describePlan(plan))
  plan.add(`src/config/project.${plan.x}`, `export const project = {
  name: ${jsString(plan.config.name)},
  description:${value.length <= 84 ? ' ' : '\n    '}${value},${plan.config.siteUrl ? `\n  url: '${plan.config.siteUrl}',` : ''}
};
`)
}

// Sets the saved theme and language before the first paint, so the page does not flash in the default ones.
export const early = (plan: Plan) => plan.multi || plan.lingual
export const themeScript = (plan: Plan) => (plan.multi ? savedTheme(plan) : '') + (plan.lingual ? `try{var l=localStorage.getItem(${jsString(languageKey(plan))});if([${plan.config.siteLanguages.map((x) => jsString(x)).join(',')}].includes(l))document.documentElement.lang=l}catch{}` : '')
const savedTheme = (plan: Plan) =>
  `try{var t=localStorage.getItem(${jsString(storageKey(plan))});if([${plan.themes.map((x) => jsString(x.id)).join(',')}].includes(t))document.documentElement.dataset.theme=t}catch{}`
export const storageKey = (plan: Plan) => plan.config.name + '-theme'

export function gitignore(plan: Plan, extra: string[] = []) {
  plan.add('.gitignore', t`
node_modules/
dist/
coverage/
${extra.join('\n')}
${plan.has('playwright') && 'playwright-report/\ntest-results/'}
*.log
*.tsbuildinfo
.env
.env.*
!.env.example
.DS_Store
.idea/
.vscode/
`)
}

const BUILDS: Partial<Record<FrameworkId, string[]>> = {
  nextjs: ['sharp'],
  angular: ['@parcel/watcher', 'esbuild', 'lmdb', 'msgpackr-extract'],
  nuxt: ['@parcel/watcher', 'esbuild'],
  astro: ['esbuild', 'sharp'],
}
const ESLINT_BUILDS: FrameworkId[] = ['nextjs', 'nuxt']
export function commonFiles(plan: Plan, { port, ignore = [], structure = [] }: { port: number; ignore?: string[]; structure?: StructureEntry[] }) {
  const { has, add } = plan
  const pm = manager(plan)
  gitignore(plan, ignore)
  if (pm.name === 'yarn') add('.yarnrc.yml', '# Yarn 2 and newer: install into node_modules like Yarn 1.\nnodeLinker: node-modules\n')
  // pnpm refuses to run install scripts that are not listed. These packages need theirs.
  const builds = [...(BUILDS[plan.config.framework] || []), ...(has('eslint') && ESLINT_BUILDS.includes(plan.config.framework) ? ['unrs-resolver'] : [])]
  if (pm.name === 'pnpm' && builds.length)
    add('pnpm-workspace.yaml', 'allowBuilds:\n' + builds.map((name) => `  ${/^@/.test(name) ? `'${name}'` : name}: true\n`).join(''))
  if (has('prettier')) {
    add('.prettierrc.json', json({ singleQuote: true, printWidth: 100, ...plan.prettier }))
    add('.prettierignore', t`
dist
coverage
${ignore.map((s) => s.replace(/^\/|\/$/g, '')).join('\n')}
${has('playwright') && 'playwright-report\ntest-results'}
package-lock.json
pnpm-lock.yaml
yarn.lock
`)
  }
  if (has('github-actions')) workflow(plan)
  readme(plan, { port, structure })
}

function workflow(plan: Plan) {
  const pm = manager(plan)
  plan.add('.github/workflows/ci.yml', t`
name: CI

on:
  push:
    branches: [main]
  pull_request:

permissions:
  contents: read

jobs:
  check:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: ${ACTIONS.checkout}
      ${pm.name === 'pnpm' && `- uses: ${ACTIONS.pnpm}\n  with:\n    version: ${PACKAGE_MANAGERS.pnpm}`}
      - uses: ${ACTIONS.node}
        with:
          node-version: 24
      ${pm.name === 'yarn' && `- run: npm install --global yarn@${PACKAGE_MANAGERS.yarn}`}
      # Commit your lockfile, then switch to a frozen install for repeatable builds.
      - run: ${pm.install}
      ${['lint', 'typecheck', 'test', 'build'].filter((s) => plan.scripts?.[s]).map((s) => `- run: ${pm.run(s)}`).join('\n')}
      ${plan.has('playwright') && `- run: ${pm.exec('playwright install --with-deps chromium')}\n- run: ${pm.run('test:e2e')}`}
`)
}

const DESCRIBE: Record<string, string> = {
  postinstall: 'Prepare the generated types, runs after each install',
  prepare: 'Prepare the generated types, runs after each install',
  dev: 'Start the development server',
  build: 'Create the production build',
  start: 'Run the production build',
  preview: 'Serve the production build locally',
  generate: 'Write every page as a file, for hosts without a server',
  typecheck: 'Check the types',
  test: 'Run the unit tests',
  'test:e2e': 'Run the browser tests',
  lint: 'Find problems with ESLint',
  format: 'Format every file',
}
const code = (...lines: (string | Falsy)[]) => '```sh\n' + lines.filter(Boolean).join('\n') + '\n```'

export function contents(plan: Plan) {
  const { config, badges, multi, menu, pages, themes, defaultTheme, components, icons } = plan
  const design = (page: PlanPage) => page.template?.name ?? page.blocks.map((b) => b.name).join(', ')
  return t`
## What is inside

- Framework: ${FRAMEWORKS[config.framework].name} ${config.version}
${menu ? `- Pages:\n${pages.map((page) => `  - \`/${page.path}\` ${markdown(page.name)}: ${design(page)}`).join('\n')}` : pages[0].template ? `- Template: ${design(pages[0])}` : `- Page made of: ${design(pages[0])}`}
${components.length > 0 && `- Components on the library page: ${components.length > 20 ? components.length : components.map((c) => c.name).join(', ')}`}
- ${multi ? `Themes: ${themes.map((x) => x.name).join(', ')} (default: ${defaultTheme.name})` : `Theme: ${defaultTheme.name}`}
${icons.length > 0 && `- Icons: ${icons.length}`}
${badges.length > 0 && `- Badges: ${badges.map((b) => b.id).join(', ')}`}
${plan.selected.map((id) => '- ' + DEPENDENCIES[id].name).join('\n')}

Template, components, themes and icons come from the [KhoSkill library](${SITE}) and are used under the MIT License. Keep \`KHOAFORGE-LICENSE.txt\` when you pass their source code on.
`.trimEnd()
}
// `paths` says where a framework keeps the files that the text mentions.
export const customise = (plan: Plan, paths: Paths = {}) => {
  const { multi, menu, badges, icons, showcase, templates, items } = plan
  const { navigation = `\`src/config/navigation.${plan.x}\` lists them, and each one has a route of its own.`, page = '`/library`', themes = 'src/themes/themes.css', item = itemDir(items[0]), register = `its entry to \`src/themes/theme-config.${plan.x}\``, badge = '<Badge variant="ID">TEXT</Badge>', icon = '<Icon name="ID" />' } = paths
  return t`
## Working with the library

${showcase && `Open ${page} to see the selected components, icons and badges.`}

Every item has its markup, its styles and its script side by side, for example in \`${item}\`. The styles use \`@scope\`, so they only apply inside the item. The script sees its own element as if it were a whole page and stops when the item leaves the page. \`@scope\` needs Chrome 118, Safari 17.4, Firefox 146 or newer.

${menu && `## Pages\n\nThe menu in the corner links the pages. ${navigation}${plan.linked ? '' : ' Buttons and links inside the library items are samples, so point them to your pages where you need them.'}`}

## Themes

\`${themes}\` holds the colours. ${templates.some((x) => !x.themed) ? `${templates.filter((x) => !x.themed).map((x) => x.name).join(', ')} ${templates.filter((x) => !x.themed).length > 1 ? 'have palettes of their own' : 'has a palette of its own'}, so a theme only changes the parts around it. ` : ''}Items follow a theme where they use \`--canvas\`, \`--card\`, \`--soft\`, \`--text\`, \`--muted\` or \`--accent\`.

${multi && `Visitors pick a theme with the switcher. The choice is stored in \`localStorage\` as \`${storageKey(plan)}\` and applied before the first paint. To add a theme, copy a block in \`themes.css\` and add ${register}.`}

${contentText(plan)}

${deployText(plan)}

${(badges.length > 0 || icons.length > 0) && '## Icons and badges\n\n```\n' + [icons.length && icon.replace('ID', icons[0]?.name), badges.length && badge.replace('ID', badges[0]?.id).replace('TEXT', badges[0]?.text.replace(/[`\n]/g, ''))].filter(Boolean).join('\n') + '\n```'}
`.trimEnd()
}

// README of the projects that do not use npm.
interface Readme {
  requirements: string[]
  commands: StructureEntry[]
  url: string
  structure: StructureEntry[]
  paths: Paths
  notes?: string | Falsy
}
export function plainReadme(plan: Plan, { requirements, commands, url, structure, paths, notes }: Readme) {
  const { config } = plan
  plan.add('README.md', t`
# ${markdown(config.name)}

${markdown(describePlan(plan))}

${config.author && `Version ${config.projectVersion} by ${markdown(config.author)}`}

${contents(plan)}

## Requirements

${requirements.map((r) => '- ' + r).join('\n')}

## Commands

| Command | Purpose |
| --- | --- |
${commands.map(([command, text]) => `| \`${command}\` | ${text} |`).join('\n')}

Open <${url}> once the development server runs.

${notes}

## Structure

${structure.map(([path, text]) => `- \`${path}\`: ${text}`).join('\n')}

${customise(plan, paths)}

Generated with [KhoSkill Generator](${SITE}generator/), catalog ${CATALOG.version}.
`)
}
export function plainWorkflow(plan: Plan, steps: string) {
  if (!plan.has('github-actions')) return
  plan.add('.github/workflows/ci.yml', t`
name: CI

on:
  push:
    branches: [main]
  pull_request:

permissions:
  contents: read

jobs:
  check:
    runs-on: ubuntu-latest
    timeout-minutes: 20
    steps:
      - uses: ${ACTIONS.checkout}
      ${steps}
`)
}

function readme(plan: Plan, { port, structure }: { port: number; structure: StructureEntry[] }) {
  const { config, has } = plan
  const pm = manager(plan)
  plan.add('README.md', t`
# ${markdown(config.name)}

${markdown(describePlan(plan))}

${contents(plan)}

## Requirements

- Node.js matching \`${CATALOG.node}\`
- ${pm.name}${pm.name === 'npm' ? ', included with Node.js' : ` ${PACKAGE_MANAGERS[pm.name]}, installed with \`npm install --global ${pm.name}@${PACKAGE_MANAGERS[pm.name]}\``}

## Getting started

${code(pm.install, pm.run('dev'))}

Open <http://localhost:${port}>.

The archive has no lockfile. The first install creates one. Commit it so that every machine gets the same versions.

## Scripts

| Command | Purpose |
| --- | --- |
${Object.keys(plan.scripts ?? {}).map((s) => `| \`${pm.run(s)}\` | ${DESCRIBE[s]} |`).join('\n')}

## Structure

${structure.map(([path, text]) => `- \`${path}\`: ${text}`).join('\n')}

${customise(plan, plan.paths)}

${hasExamples(plan) && '## Examples\n\nOpen `/examples` to see the selected libraries at work. When you no longer need them, delete `src/examples` and its route.'}

${has('playwright') && '## Browser tests\n\nInstall the browser once, then run the tests:\n\n' + code(pm.exec('playwright install chromium'), pm.run('test:e2e'))}

${has('docker') && `## Docker\n\n${code(`docker build -t ${config.name} .`, `docker run --rm -p 8080:${plan.dockerPort} ${config.name}`)}\n\nThen open <http://localhost:8080>.`}

Generated with [KhoSkill Generator](${SITE}generator/), catalog ${CATALOG.version}.
`)
}

// ----- Docker -----
export function dockerIgnore(plan: Plan, extra: string[] = []) {
  plan.add('.dockerignore', ['node_modules', 'dist', 'coverage', '.git', '.env', '.env.*', '*.log', ...extra].join('\n') + '\n')
}
export function dockerBuild(plan: Plan) {
  const pm = plan.config.packageManager ?? 'npm'
  return t`
FROM ${CATALOG.nodeImage} AS build
WORKDIR /app
${pm !== 'npm' && `RUN npm install --global --force ${pm}@${PACKAGE_MANAGERS[pm]}`}
COPY package.json ${{ npm: 'package-lock.json*', pnpm: 'pnpm-lock.yaml* pnpm-workspace.yaml*', yarn: 'yarn.lock*' }[pm]} ./
RUN ${pm} install
COPY . .
RUN ${manager(plan).run('build')}
`
}
// For frameworks that write plain files. `dir` is their output folder.
export function dockerStatic(plan: Plan, dir: string, { fallback = '=404' } = {}) {
  if (!plan.has('docker')) return
  plan.dockerPort = 80
  dockerIgnore(plan, [dir.split('/')[0], ...(plan.has('playwright') ? ['playwright-report', 'test-results'] : [])].filter((x) => x !== 'dist'))
  plan.add('Dockerfile', dockerBuild(plan) + `\nFROM ${NGINX_IMAGE}\nCOPY nginx.conf /etc/nginx/conf.d/default.conf\nCOPY --from=build /app/${dir} /usr/share/nginx/html\nEXPOSE 80\n`)
  plan.add('nginx.conf', `server {\n  listen 80;\n  root /usr/share/nginx/html;\n\n  location / {\n    add_header Cache-Control "no-cache";\n    try_files $uri $uri.html $uri/ ${fallback};\n  }\n}\n`)
}
export const NGINX = t`
server {
  listen 80;
  root /usr/share/nginx/html;

  # Vite puts a content hash in these names, so they can be cached for good.
  location /assets/ {
    add_header Cache-Control "public, max-age=31536000, immutable";
    try_files $uri =404;
  }

  # Client-side routes all load the same page.
  location / {
    add_header Cache-Control "no-cache";
    try_files $uri $uri.html $uri/ /index.html;
  }
}
`

// ----- Vite -----
export function viteHtml(plan: Plan, mount: string, entry: string) {
  const { config } = plan
  const text = xml(aboutOf(plan, plan.home))
  plan.add('index.html', t`
<!doctype html>
<html lang="${plan.lang}">
  <head>
    <meta charset="UTF-8" />
    ${iconLink(plan)}
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    ${text.length <= 54 ? `<meta name="description" content="${text}" />` : `<meta\n  name="description"\n  content="${text}"\n/>`}
    ${metaTags(plan, plan.home)}
    <title>${xml(config.name)}</title>
    ${early(plan) && `<!-- Applies the saved ${plan.multi ? 'theme' : 'language'} before the first paint. -->\n<script>\n  ${themeScript(plan)}\n</script>`}
  </head>
  <body>
    <div id="${mount}"></div>
    <script type="module" src="${entry}"></script>
  </body>
</html>
`)
  publicFiles(plan, 'public/')
}

export function viteFiles(plan: Plan, { imports, call, setup, testImports, testPlugins = [] }: { imports: string; call: string; setup?: string; testImports?: string; testPlugins?: string[] }) {
  const { has, x, add } = plan
  const plugins = [call, has('tailwind') && 'tailwindcss()', plan.menu && 'pageFiles()', ...(has('vitest') ? testPlugins : [])].filter(Boolean)
  add(`vite.config.${x}`, t`
${imports}
${has('tailwind') && "import tailwindcss from '@tailwindcss/vite';"}
${has('vitest') && testImports}
import { defineConfig } from '${has('vitest') ? 'vitest/config' : 'vite'}';
${plan.menu && "import { pageFiles } from './page-files." + x + "';"}

export default defineConfig({
  ${has('github-pages') && `// The folder that a host serves the site from. The workflow for GitHub Pages sets it.
base: (process.env.BASE_PATH ?? '') + '/',`}
  plugins: [${plugins.join(', ')}],
  ${has('vitest') && t`
test: {
  environment: 'jsdom',
  include: ['src/**/*.test.{js,jsx,ts,tsx}'],
  ${setup && `setupFiles: ['${setup}'],`}
},
`}
});
`)
  if (plan.menu)
    add(`page-files.${x}`, t`
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ${plan.ts && 'type Plugin, '}runnerImport } from 'vite';

const escape = (text${plan.T(': string')}) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');

// Writes an HTML file with its own title and description for every page. Search engines and link
// previews read them without running the app, and static hosts find each address.
export function pageFiles()${plan.T(': Plugin')} {
  let folder = 'dist';
  let navigation = '';
  return {
    name: 'page-files',
    apply: 'build',
    configResolved({ root, build }) {
      folder = resolve(root, build.outDir);
      navigation = resolve(root, 'src/config/navigation.${x}');
    },
    async closeBundle() {
      const { module } = await runnerImport${plan.ts && "<typeof import('./src/config/navigation')>"}(navigation);
      const { pageDescription, pages, pageTitle } = module;
      const home = readFileSync(resolve(folder, 'index.html'), 'utf8');
      for (const { path } of pages.slice(1)) {
        const [title, description] = [pageTitle(path), pageDescription(path)].map(escape);
        const html = home
          .replace(/(<title>)[^<]*/, (_, tag) => tag + title)
          .replace(/(property="og:title"\s+content=")[^"]*/, (_, tag) => tag + title)
          .replace(/((?:name|property)="(?:og:)?description"\s+content=")[^"]*/g, (_, tag) => tag + description)
          .replace(/(property="og:url"\s+content="[^"]*)\/(?=")/, (_, tag) => tag + path);
        writeFileSync(resolve(folder, path.slice(1) + '.html'), html);
      }
    },
  };
}
`)
  if (plan.ts) {
    add('tsconfig.json', t`
{
  "files": [],
  "references": [{ "path": "./tsconfig.app.json" }, { "path": "./tsconfig.node.json" }]
}
`)
    add('tsconfig.node.json', t`
{
  "compilerOptions": {
    "tsBuildInfoFile": "./node_modules/.tmp/tsconfig.node.tsbuildinfo",
    "target": "es2023",
    "lib": ["ES2023", "DOM"],
    "types": ["node"],
    "module": "esnext",
    "moduleResolution": "bundler",
    ${plan.menu && '"allowImportingTsExtensions": true,'}
    "verbatimModuleSyntax": true,
    "moduleDetection": "force",
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true
  },
  "include": ["vite.config.ts"${plan.menu ? ', "page-files.ts"' : ''}${has('playwright') ? ', "playwright.config.ts", "e2e"' : ''}]
}
`)
  }
  playwright(plan, 5173)
  if (has('docker')) {
    plan.dockerPort = 80
    dockerIgnore(plan, has('playwright') ? ['playwright-report', 'test-results'] : [])
    add('Dockerfile', dockerBuild(plan) + `\nFROM ${NGINX_IMAGE}\nCOPY nginx.conf /etc/nginx/conf.d/default.conf\nCOPY --from=build /app/dist /usr/share/nginx/html\nEXPOSE 80\n`)
    add('nginx.conf', NGINX)
  }
}

export function playwright(plan: Plan, port: number) {
  if (!plan.has('playwright')) return
  const { x, multi, menu, pages, themes, defaultTheme } = plan
  const other = themes.find((theme) => theme !== defaultTheme)
  plan.add(`playwright.config.${x}`, t`
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: 'http://localhost:${port}', trace: 'on-first-retry' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: '${manager(plan).run('dev')}',
    url: 'http://localhost:${port}',
    reuseExistingServer: !process.env.CI,
  },
});
`)
  plan.add(`e2e/home.spec.${x}`, t`
import { expect, test } from '@playwright/test';

test('the home page shows its design', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.${markOf(plan.home)}')).toBeVisible();
});

${menu && `test('the menu leads to every page', async ({ page }) => {
  await page.goto('/');
  for (const [name, mark] of [
${pages.map((p) => `    [${jsString(p.name)}, '${markOf(p)}'],`).join('\n')}
  ]) {
    const link = page.locator('.site-nav').getByRole('link', { name, exact: true });
    await link.click();
    await expect(link).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('.' + mark)).toBeAttached();
  }
});`}

${multi && `test('the chosen theme survives a reload', async ({ page }) => {
  await page.goto('/');
  // The switcher reacts once the scripts of the page have started.
  await expect(async () => {
    await page.locator('.theme-switcher select').selectOption('${other?.id}');
    await expect(page.locator('html')).toHaveAttribute('data-theme', '${other?.id}', { timeout: 500 });
  }).toPass();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', '${other?.id}');
  await expect(page.locator('.theme-switcher select')).toHaveValue('${other?.id}');
});`}
`)
}

export const themeConfig = (plan: Plan) => t`
export const themes = [
${plan.themes.map((x) => `  { id: '${x.id}', name: '${x.name}' },`).join('\n')}
]${plan.ts && ' as const'};

${plan.ts && "export type ThemeId = (typeof themes)[number]['id'];"}

export const defaultTheme${plan.T(': ThemeId')} = '${plan.defaultTheme.id}';
export const storageKey = '${storageKey(plan)}';

export function isTheme(value${plan.T(': unknown')})${plan.T(': value is ThemeId')} {
  return themes.some((theme) => theme.id === value);
}
`

// Sample remote data, served from public/ so that it works offline.
export const hasTasks = (plan: Plan) => plan.has('tanstack-query', 'axios') || (plan.has('zod') && !plan.has('react-hook-form'))
export function tasks(plan: Plan, url: string) {
  const { has, T, ts, add, x } = plan
  add('public/tasks.json', json([
    { id: 1, title: 'Read the README', done: true },
    { id: 2, title: 'Change a theme colour', done: false },
    { id: 3, title: 'Deploy the site', done: false },
  ]))
  const [axios, zod] = [has('axios'), has('zod')]
  add(`src/examples/tasks.${x}`, t`
${axios && "import axios from 'axios';"}
${zod && "import { z } from 'zod';"}

${zod
    ? `const taskSchema = z.object({ id: z.number(), title: z.string(), done: z.boolean() });${ts ? '\n\nexport type Task = z.infer<typeof taskSchema>;' : ''}`
    : ts && 'export interface Task {\n  id: number;\n  title: string;\n  done: boolean;\n}'}

export async function fetchTasks()${T(': Promise<Task[]>')} {
  ${axios
    ? `const { data } = await axios.get${ts && !zod ? '<Task[]>' : ''}(${url});`
    : `const response = await fetch(${url});
if (!response.ok) throw new Error(\`Request failed with status \${response.status}\`);
const data = await response.json();`}
  return ${zod ? 'z.array(taskSchema).parse(data)' : 'data'};
}
`)
}
export const VITE_URL = '`${import.meta.env.BASE_URL}tasks.json`'
