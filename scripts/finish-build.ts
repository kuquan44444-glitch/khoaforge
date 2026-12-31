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
// Every page except the design detail pages, which are stored once opened.
const pages = files.filter((f) => /(^|\/)index\.html$/.test(f) && !/^(component|template|components\/.+)\//.test(f)).map((f) => f.slice(0, -'index.html'.length))
const code = files.filter((f) => /^_next\/static\/.*\.(js|css|json)$/.test(f))
const codeText = new Map(code.map((f) => [f, readFileSync(join(OUT, f), 'utf8')]))
// The designs as components, one file each. Design chunks are runtime-cached
// only after a visitor actually opens that design; precaching them (480
// Lucian chunks alone were about 10 MB) buries a phone before it can browse.
const designs = code.filter((f) => f.endsWith('.js') && /\bown:(![01]|true|false),html:/.test(codeText.get(f)!))
const lucianDesigns = designs.filter((f) => codeText.get(f)!.includes('lucian-'))
// Nobody can sign in without a connection, and most visitors never do.
const firebase = code.filter((f) => /identitytoolkit\.googleapis|firestore\.googleapis/.test(codeText.get(f)!))
if (!firebase.length) throw Error('The code of Firebase was not found')
// Precache only code the precached pages reference up front. Every other
// chunk (designs, the full library/catalog, Generator, Firebase) is a dynamic
// chunk and enters the bounded runtime cache only when actually used. The old
// "all remaining code" rule precached the 5.35 MB catalog even on Docs.
const referenced = new Set<string>()
for (const page of pages) {
  const html = readFileSync(join(OUT, page, 'index.html'), 'utf8')
  for (const match of html.matchAll(/(_next\/static\/[^"'\\ ]+\.(?:js|css|json))/g)) referenced.add(match[1])
}
const assets = code.filter((f) => referenced.has(f) && !designs.includes(f) && !firebase.includes(f))
if (assets.some((f) => designs.includes(f))) throw Error('A design chunk leaked into the precache assets')
// The interface is Vietnamese, so the two parts of the font with its letters are enough.
const fonts = files.filter((f) => /^_next\/static\/media\/be-vietnam-pro-\d+-(vi|latin)[.-].*\.woff2$/.test(f))
if (fonts.length !== 8 || !assets.length || !designs.length || !lucianDesigns.length) throw Error(`Unexpected build output: ${fonts.length} fonts, ${assets.length} scripts and styles, ${designs.length} designs`)
const list = ['manifest.webmanifest', 'icons/icon-192.png', 'icons/icon.svg', ...pages, ...assets, ...fonts].map((f) => './' + f)

const hash = createHash('sha256')
for (const file of files) if (file !== 'sw.js') hash.update(file).update(readFileSync(join(OUT, file)))
const source = `// Written by scripts/finish-build.ts.
// Pages come from the network first, so a new deployment shows up at once. Files below _next/static
// have a new name whenever they change, so a stored copy is always right and needs no request.
// Design chunks are not precached: they enter the bounded runtime cache only
// after a visitor opens that design.
const CACHE = 'khoaforge-${hash.digest('hex').slice(0, 12)}'
const RUNTIME = 'khoaforge-runtime-v1'
const FILES = ${JSON.stringify(list, null, 2)}
const MAX_RUNTIME_ENTRIES = 180
const MAX_RUNTIME_AGE = 7 * 24 * 60 * 60 * 1000
const MAX_RUNTIME_ITEM = 1500000
const CACHED_AT = 'x-khoskill-cached-at'

const fresh = (response) => {
  if (!response) return null
  const at = Number(response.headers.get(CACHED_AT))
  return at && Date.now() - at > MAX_RUNTIME_AGE ? null : response
}
async function runtimeMatch(request) {
  const cache = await caches.open(RUNTIME)
  const hit = await cache.match(request)
  if (!hit) return null
  if (fresh(hit)) return hit
  await cache.delete(request)
  return null
}
async function trimRuntime(cache) {
  const keys = await cache.keys()
  if (keys.length <= MAX_RUNTIME_ENTRIES) return
  const entries = []
  for (const key of keys) {
    const response = await cache.match(key)
    entries.push([Number(response?.headers.get(CACHED_AT)) || 0, key])
  }
  entries.sort((a, b) => a[0] - b[0])
  const now = Date.now()
  let excess = keys.length - MAX_RUNTIME_ENTRIES
  for (const [at, key] of entries) {
    if (excess <= 0 && at && now - at <= MAX_RUNTIME_AGE) break
    await cache.delete(key)
    excess--
  }
}
async function putRuntime(request, response) {
  const url = new URL(request.url)
  // Query variants, range requests and oversized responses are not stored;
  // they were the unbounded-growth path in the old runtime cache.
  if (url.search || request.headers.has('range')) return
  const length = Number(response.headers.get('content-length'))
  if (length > MAX_RUNTIME_ITEM) return
  const headers = new Headers(response.headers)
  headers.set(CACHED_AT, String(Date.now()))
  const copy = new Response(response.clone().body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
  const cache = await caches.open(RUNTIME)
  await cache.put(request, copy)
  await trimRuntime(cache)
}

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)))
  self.skipWaiting()
})
self.addEventListener('activate', (event) => {
  // Other projects share this origin on GitHub Pages, so remove only KhoaForge caches.
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('khoaforge-') && k !== CACHE && k !== RUNTIME)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})
self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return
  // A link from an email holds a code that nobody should find in the cache.
  if (request.url.includes('oobCode=')) return
  const network = () =>
    fetch(request).then((response) => {
      if (response.ok) event.waitUntil(putRuntime(request, response))
      return response
    })
  if (request.url.startsWith(self.registration.scope + '_next/static/')) {
    return event.respondWith(
      caches
        .open(CACHE)
        .then((cache) => cache.match(request))
        .then((hit) => hit || runtimeMatch(request))
        .then((hit) => hit || network()),
    )
  }
  event.respondWith(
    network().catch(async () => {
      const runtime = await runtimeMatch(request)
      if (runtime) return runtime
      const cache = await caches.open(CACHE)
      const hit = await cache.match(request, { ignoreSearch: true })
      return hit || (request.mode === 'navigate' && (await cache.match('./'))) || Response.error()
    }),
  )
})
`
writeFileSync(join(OUT, 'sw.js'), source)
console.log(`Service worker: ${list.length} precached files; ${designs.length} design chunks (${lucianDesigns.length} Lucian) runtime-cached only when opened`)
