// Finishes the build in out/: writes the service worker with the list of files that offline visits
// need, and copies the documents that people and other sites link to.
import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { COMPONENTS, TEMPLATES } from '../src/generator/catalog/library.ts'
import { BASE_NAME, registryBase, registryItem } from '../src/generator/core/item.ts'

const ROOT = fileURLToPath(new URL('../', import.meta.url))
const OUT = join(ROOT, 'out')
for (const name of ['LICENSE', 'OFL.txt', 'PRIVACY.md', 'TERMS.md', 'THIRD_PARTY.md']) copyFileSync(join(ROOT, name), join(OUT, name))
// Bundled code loses its license notes, so they are published next to it.
const NOTICES: [name: string, path: string][] = [
  ['Next.js', 'node_modules/next/license.md'],
  ['React', 'node_modules/react/LICENSE'],
  ['React DOM', 'node_modules/react-dom/LICENSE'],
  ['Scheduler', 'node_modules/scheduler/LICENSE'],
  ['Lenis', 'node_modules/lenis/LICENSE'],
  ['Tailwind CSS', 'node_modules/tailwindcss/LICENSE'],
  ['idb', 'node_modules/idb/LICENSE'],
  // Firebase names its license but does not ship the text. TypeScript has the same one.
  ['Firebase JavaScript SDK, Copyright Google LLC', 'node_modules/typescript/LICENSE.txt'],
  ['Badge data', 'src/data/badges.LICENSE'],
]
const notices = NOTICES.map(([name, path]) => `${name}\n${'='.repeat(name.length)}\n\n${readFileSync(join(ROOT, path), 'utf8').trim()}\n`)
writeFileSync(join(OUT, 'third-party-licenses.txt'), notices.join('\n\n'))
// Without this file GitHub Pages would leave out every folder that starts with an underscore.
writeFileSync(join(OUT, '.nojekyll'), '')

// The entries that `npx shadcn add` reads, one for each design.
mkdirSync(join(OUT, 'r'), { recursive: true })
const entries = await Promise.all([registryBase(), ...[...Object.keys(COMPONENTS), ...Object.keys(TEMPLATES)].map(registryItem)])
if (new Set(entries.map((entry) => entry.name)).size !== entries.length || entries[0].name !== BASE_NAME) throw Error('Two registry entries have the same name')
for (const entry of entries) writeFileSync(join(OUT, 'r', entry.name + '.json'), JSON.stringify(entry))

// On Windows, Next.js writes the data of a page to __next.icons/__PAGE__.txt, but pages ask for
// __next.icons.__PAGE__.txt, the name it has on other systems.
for (const entry of readdirSync(OUT, { recursive: true, withFileTypes: true })) {
  if (!entry.isDirectory() || !entry.name.startsWith('__next.')) continue
  const folder = join(entry.parentPath, entry.name)
  for (const file of readdirSync(folder, { recursive: true, withFileTypes: true })) {
    if (!file.isFile()) continue
    const path = join(file.parentPath, file.name)
    renameSync(path, `${folder}.${path.slice(folder.length + 1).replaceAll(/[\\/]/g, '.')}`)
  }
  rmSync(folder, { recursive: true })
}

const files = readdirSync(OUT, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => join(entry.parentPath, entry.name).slice(OUT.length + 1).replaceAll('\\', '/'))
  .sort()
// Every page except the 230 designs, which are stored once they have been opened.
const pages = files.filter((f) => /(^|\/)index\.html$/.test(f) && !/^(component|template|components\/.+)\//.test(f)).map((f) => f.slice(0, -'index.html'.length))
const code = files.filter((f) => /^_next\/static\/.*\.(js|css|json)$/.test(f))
// The designs as components, one file each. Every other file is part of the site itself.
// Migrated Lucian designs are cached when opened, not precached: 480 of them would bury a phone.
const designs = code.filter((f) => f.endsWith('.js') && /\bown:(![01]|true|false),html:/.test(readFileSync(join(OUT, f), 'utf8')) && !readFileSync(join(OUT, f), 'utf8').includes('lucian-'))
// Nobody can sign in without a connection, and most visitors never do.
const firebase = code.filter((f) => /identitytoolkit\.googleapis|firestore\.googleapis/.test(readFileSync(join(OUT, f), 'utf8')))
if (!firebase.length) throw Error('The code of Firebase was not found')
const assets = code.filter((f) => !designs.includes(f) && !firebase.includes(f))
// The interface is Vietnamese, so the two parts of the font with its letters are enough.
const fonts = files.filter((f) => /^_next\/static\/media\/be-vietnam-pro-\d+-(vi|latin)[.-].*\.woff2$/.test(f))
if (fonts.length !== 8 || !assets.length || !designs.length) throw Error(`Unexpected build output: ${fonts.length} fonts, ${assets.length} scripts and styles, ${designs.length} designs`)
const list = ['manifest.webmanifest', 'icons/icon-192.png', 'icons/icon.svg', ...pages, ...assets, ...fonts].map((f) => './' + f)

const hash = createHash('sha256')
for (const file of files) if (file !== 'sw.js') hash.update(file).update(readFileSync(join(OUT, file)))
const source = `// Written by scripts/finish-build.ts.
// Pages come from the network first, so a new deployment shows up at once. Files below _next/static
// have a new name whenever they change, so a stored copy is always right and needs no request.
const CACHE = 'khoaforge-${hash.digest('hex').slice(0, 12)}'
const FILES = ${JSON.stringify(list, null, 2)}
const DESIGNS = ${JSON.stringify(designs.map((f) => './' + f), null, 2)}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then(async (cache) => {
      await cache.addAll(FILES)
      // A few at a time, so the page that is open keeps the connection for itself.
      for (let i = 0; i < DESIGNS.length; i += 4) await Promise.allSettled(DESIGNS.slice(i, i + 4).map((file) => cache.add(file)))
    }),
  )
  self.skipWaiting()
})
self.addEventListener('activate', (event) => {
  // Other projects share this origin on GitHub Pages, so remove only KhoaForge caches.
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('khoaforge-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})
self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return
  const network = () =>
    fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone()
          event.waitUntil(caches.open(CACHE).then((cache) => cache.put(request, copy)))
        }
        return response
      })
  // A link from an email holds a code that nobody should find in the cache.
  if (request.url.includes('oobCode=')) return
  if (request.url.startsWith(self.registration.scope + '_next/static/')) return event.respondWith(caches.match(request).then((hit) => hit || network()))
  event.respondWith(
    network().catch(async () => {
        const cache = await caches.open(CACHE)
        const hit = await cache.match(request, { ignoreSearch: true })
        return hit || (request.mode === 'navigate' && (await cache.match('./'))) || Response.error()
      }),
  )
})
`
writeFileSync(join(OUT, 'sw.js'), source)
console.log(`Service worker: ${list.length} files and ${designs.length} designs for offline visits`)
