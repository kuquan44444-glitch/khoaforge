import { BASE } from '../designs/base.ts'
const isLite = () => typeof document !== 'undefined' && (document.documentElement.classList.contains('lite') || (matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) <= 430))

export interface DesignSource {
  id: string
  name: string
  size: [width: number, height: number]
  // Has a palette of its own, which a theme leaves alone.
  own: boolean
  html: string
  css: string
  run?: (page: Page) => void
}
export type Page = ReturnType<typeof createPage>['page']
// The colours replace those of the design, such as --accent, unless it has a palette of its own.
export interface Look {
  mode: 'light' | 'dark'
  colors?: Record<string, string>
}
export interface PageOptions extends Look {
  // A card shows the finished design and moves only while the pointer is on it. Many openings at
  // once are what makes a list slow.
  card: boolean
  still: boolean
}

const sheets = new Map<string, CSSStyleSheet>()
const sheetCap = () => (isLite() ? 8 : 32)
function sheet(css: string) {
  let made = sheets.get(css)
  if (made) {
    sheets.delete(css)
    sheets.set(css, made)
    return made
  }
  made = new CSSStyleSheet()
  made.replaceSync(css)
  sheets.set(css, made)
  while (sheets.size > sheetCap()) sheets.delete(sheets.keys().next().value!)
  return made
}

// Dispose registry: designs create their own observers/audio contexts with
// the global constructors. Track the ones created while a design runs (or in
// its rAF/timer/event callbacks) so close() can really release them.
interface Registry { observers: Set<{ disconnect(): void }>; audio: Set<{ close(): Promise<void> }> }
let activeRegistry: Registry | null = null
const withRegistry = <T,>(registry: Registry, run: () => T): T => {
  const before = activeRegistry
  activeRegistry = registry
  try { return run() } finally { activeRegistry = before }
}
let patched = false
function patchGlobals() {
  if (patched) return
  patched = true
  for (const name of ['IntersectionObserver', 'ResizeObserver', 'MutationObserver'] as const) {
    const Orig = globalThis[name] as typeof IntersectionObserver
    if (!Orig) continue
    globalThis[name] = class extends Orig {
      constructor(cb: IntersectionObserverCallback, opts?: IntersectionObserverInit) {
        const registry = activeRegistry
        super((entries, observer) => (registry ? withRegistry(registry, () => cb(entries as never, observer as never)) : cb(entries as never, observer as never)), opts)
        registry?.observers.add(this)
      }
      override disconnect() { super.disconnect() }
    } as never
  }
  const OrigAudio = globalThis.AudioContext
  if (OrigAudio) {
    globalThis.AudioContext = class extends OrigAudio {
      constructor(...args: ConstructorParameters<typeof AudioContext>) {
        super(...args)
        activeRegistry?.audio.add(this)
      }
    }
  }
}
const STILL = '*, ::before, ::after { animation: none !important; transition: none !important; }'
// iOS Safari zooms the whole page when a focused field's font is under 16px, and in the
// fixed full-screen reel that zoom never settles back. Lucian's gallery has no guard for
// this (viewport initial-scale=1, designs scaled by transform), so the guard lives here.
const FIELD =
  "input:not([type='checkbox'],[type='radio'],[type='range'],[type='color'],[type='file'],[type='hidden'],[type='button'],[type='submit'],[type='reset'],[type='image']),textarea,select,[contenteditable]"
// What happens in a design stays there. Keys typed in its fields are not shortcuts of the site.
const PRIVATE = ['keydown', 'keyup', 'keypress', 'click', 'dblclick', 'contextmenu', 'pointerdown', 'mousedown', 'input', 'change', 'copy', 'cut', 'paste']

const rename = (selector: string) => selector.replace(/(^|[\s,>+~(])(html|body)(?![\w-])/g, (_, before: string, tag: string) => before + (tag === 'html' ? 'kf-page' : 'kf-body'))
// What the script of a design sees as its window. Coordinates are those of the design, however
// small the site shows it.
function createPage(host: HTMLElement, shadow: ShadowRoot, root: HTMLElement, body: HTMLElement, signal: AbortSignal, registry: Registry) {
  const box = () => {
    const rect = host.getBoundingClientRect()
    return { left: rect.left, top: rect.top, scale: rect.width / host.offsetWidth || 1 }
  }
  const x = (e: { clientX: number }) => (e.clientX - box().left) / box().scale
  const y = (e: { clientY: number }) => (e.clientY - box().top) / box().scale

  const held: FrameRequestCallback[] = []
  let resting = false
  let drawing = false
  const guard = (run: FrameRequestCallback) => (time: number) => signal.aborted || withRegistry(registry, () => run(time))
  function requestAnimationFrame(run: FrameRequestCallback) {
    drawing = true
    return resting ? held.push(run) : globalThis.requestAnimationFrame(guard(run))
  }

  function listen(type: string, listener: EventListener, options?: AddEventListenerOptions | boolean) {
    if (type !== 'resize') return root.addEventListener(type, (e) => withRegistry(registry, () => (listener as EventListener).call(root, e)), { ...(typeof options === 'object' ? options : { capture: options }), signal })
    let first = true
    const observer = new ResizeObserver(() => (first ? (first = false) : listener.call(root, new Event('resize'))))
    observer.observe(root)
    signal.addEventListener('abort', () => observer.disconnect())
  }
  const own: Record<string | symbol, unknown> = {
    body,
    documentElement: root,
    head: root,
    querySelector: (selector: string) => shadow.querySelector(rename(selector)),
    querySelectorAll: (selector: string) => shadow.querySelectorAll(rename(selector)),
    getElementById: (id: string) => shadow.getElementById(id),
    elementsFromPoint: (left: number, top: number) => shadow.elementsFromPoint(left * box().scale + box().left, top * box().scale + box().top),
    addEventListener: listen,
  }
  const handlers = root as unknown as Record<string | symbol, unknown>
  const page = {
    x,
    y,
    box(element: Element) {
      const rect = element.getBoundingClientRect()
      const { left, top, scale } = box()
      return new DOMRect((rect.left - left) / scale, (rect.top - top) / scale, rect.width / scale, rect.height / scale)
    },
    // A real modal dialog would cover the site, so this one covers the design.
    modal(dialog: HTMLDialogElement) {
      const backdrop = document.createElement('kf-backdrop')
      dialog.before(backdrop)
      dialog.dataset.modal = ''
      dialog.show()
      backdrop.onclick = () => dialog.click()
      dialog.addEventListener(
        'close',
        () => {
          backdrop.remove()
          delete dialog.dataset.modal
        },
        { once: true },
      )
    },
    get innerWidth() {
      return root.offsetWidth
    },
    get innerHeight() {
      return root.offsetHeight
    },
    get scrollY() {
      return root.scrollTop
    },
    get budget() {
      const fps = Number(host.dataset.budgetFps) || (isLite() ? 30 : 60)
      const dpr = Number(host.dataset.budgetDpr) || (isLite() ? 1 : Math.min(2, devicePixelRatio || 1))
      return { fps, dpr, visualWidth: host.getBoundingClientRect().width }
    },
    document: new Proxy(document, {
      get(target, key) {
        if (key === 'activeElement') return shadow.activeElement === root ? body : (shadow.activeElement ?? body)
        if (key in own) return own[key]
        const value: unknown = Reflect.get(target, key, target)
        return typeof value === 'function' ? value.bind(target) : value
      },
      set(target, key, value) {
        if (String(key).startsWith('on')) handlers[key] = value
        else Reflect.set(target, key, value, target)
        return true
      },
    }),
    // Takes window.onresize = … and the like.
    window: new Proxy({} as Record<string, EventListener>, {
      set(_, key, listener: EventListener) {
        listen(String(key).slice(2), listener)
        return true
      },
    }),
    addEventListener: listen,
    removeEventListener: (type: string, listener: EventListener) => root.removeEventListener(type, listener),
    requestAnimationFrame,
    setTimeout: (run: (...values: unknown[]) => void, delay?: number, ...values: unknown[]) =>
      setTimeout(() => signal.aborted || withRegistry(registry, () => run(...values)), delay),
    setInterval(run: (...values: unknown[]) => void, delay?: number, ...values: unknown[]) {
      const id = setInterval(() => resting || withRegistry(registry, () => run(...values)), delay)
      signal.addEventListener('abort', () => clearInterval(id))
      return id
    },
    matchMedia(query: string) {
      const width = /^\(max-width: (\d+)px\)$/.exec(query)
      return width ? Object.assign(new EventTarget(), { matches: root.offsetWidth <= Number(width[1]) }) : matchMedia(query)
    },
    scrollTo: (options: ScrollToOptions) => root.scrollTo(options),
    getSelection: () => (shadow as ShadowRoot & { getSelection?: () => Selection | null }).getSelection?.() ?? getSelection(),
  }
  return {
    page,
    // Its script draws frame by frame, so nothing can skip to the end.
    draws: () => drawing,
    rest(on: boolean) {
      resting = on
      if (!on) held.splice(0).forEach((run) => requestAnimationFrame(run))
    },
  }
}

// Shows a design inside an element and runs its script. Its styles and IDs stay in a shadow root.
export function openPage(host: HTMLElement, design: DesignSource, { card, still, ...initialLook }: PageOptions) {
  let look: Look = initialLook
  const controller = new AbortController()
  const { signal } = controller
  const shadow = host.shadowRoot ?? host.attachShadow({ mode: 'open' })
  patchGlobals()
  const registry: Registry = { observers: new Set(), audio: new Set() }
  // In a gallery tile or the full reel the design floats on the slide glow, as on Lucian:
  // the base canvas colour must not paint an opaque white/black box over it. This sheet sits
  // before the design's own CSS, so a background the design itself sets still wins.
  const clear = host.classList.contains('mini') ? [sheet('kf-page,kf-body{background:transparent}')] : []
  const paletteCss = () => `[data-page][data-theme] { ${look.colors && !design.own ? Object.entries(look.colors).map(([name, value]) => `--${name}: ${value};`).join(' ') : ''} }`
  shadow.adoptedStyleSheets = [sheet(BASE), sheet(paletteCss()), ...clear, sheet(design.css), ...(still ? [sheet(STILL)] : [])]
  const root = document.createElement('kf-page')
  const body = document.createElement('kf-body')
  root.dataset.page = ''
  // The reset of the styles takes the language of the site with it, which hyphenation needs.
  root.lang = document.documentElement.lang
  function paint(next: Look) {
    look = next
    root.dataset.theme = next.colors && design.own ? 'dark' : next.mode
    const clearSheet = host.classList.contains('mini') ? [sheet('kf-page,kf-body{background:transparent}')] : []
    shadow.adoptedStyleSheets = [sheet(BASE), sheet(paletteCss()), ...clearSheet, sheet(design.css), ...(still ? [sheet(STILL)] : [])]
  }
  paint(look)
  // A click gives the design the keyboard, as it would in a window of its own.
  root.tabIndex = -1
  body.innerHTML = design.html
  root.append(body)
  shadow.replaceChildren(root)
  // On touch devices a text field under 16px makes iOS zoom the page on focus. Raise only
  // those fields to 16px; a design's larger field fonts and layout stay as drawn. Fields a
  // design creates later are caught on focus, before typing starts.
  const guardField = (field: Element) => {
    const el = field as HTMLElement
    if (matchMedia('(pointer:coarse)').matches && parseFloat(getComputedStyle(el).fontSize) < 16) el.style.fontSize = '16px'
  }
  shadow.querySelectorAll(FIELD).forEach(guardField)
  shadow.addEventListener('focusin', (e) => (e.target as Element).matches?.(FIELD) && guardField(e.target as Element), { signal })

  for (const type of PRIVATE) shadow.addEventListener(type, (e) => e.stopPropagation(), { signal })
  shadow.addEventListener('wheel', (e) => e.defaultPrevented && e.stopPropagation(), { signal })
  // Forms and links have nowhere to go.
  shadow.addEventListener(
    'submit',
    (e) => {
      e.stopPropagation()
      if ((e.target as HTMLFormElement).method !== 'dialog') e.preventDefault()
    },
    { signal },
  )
  shadow.addEventListener(
    'click',
    (e) => {
      const link = (e.target as Element).closest('a[href]')
      if (!link || e.defaultPrevented) return
      e.preventDefault()
      const id = link.getAttribute('href')!.replace(/^#/, '')
      const target = id && shadow.getElementById(id)
      if (target) root.scrollTo({ top: root.scrollTop + target.getBoundingClientRect().top - root.getBoundingClientRect().top })
    },
    { signal },
  )
  root.addEventListener('keydown', (e) => e.key === 'Escape' && shadow.querySelector<HTMLDialogElement>('dialog[data-modal]')?.close(), { signal })

  const { page, draws, rest: hold } = createPage(host, shadow, root, body, signal, registry)
  let timer: ReturnType<typeof setTimeout> | undefined
  function pause() {
    root.dataset.rest = ''
    hold(true)
  }
  function wake(duration = 0) {
    clearTimeout(timer)
    if (still) return pause()
    delete root.dataset.rest
    hold(false)
    if (duration) timer = setTimeout(pause, duration)
  }
  try {
    withRegistry(registry, () => design.run?.(page))
  } catch (error) {
    console.error(design.name, error)
  }
  if (card) {
    const finish = () => {
      for (const animation of root.getAnimations({ subtree: true })) if (animation.effect!.getComputedTiming().endTime !== Infinity) animation.finish()
    }
    root.addEventListener('animationstart', () => 'rest' in root.dataset && finish(), { signal })
    if (draws()) {
      // A live card keeps looping while it is on the screen and rests off it or in a hidden
      // tab. How many may live at once is capped in previews.ts, so a list stays light.
      root.dataset.rest = ''
      let inside = false
      const sync = () => (inside && !document.hidden ? wake() : pause())
      const observer = new IntersectionObserver((entries) => {
        inside = entries.at(-1)!.isIntersecting
        sync()
      })
      observer.observe(host)
      document.addEventListener('visibilitychange', sync, { signal })
      signal.addEventListener('abort', () => observer.disconnect())
    } else {
      pause()
      finish()
    }
    const touch = () => wake()
    root.addEventListener('pointermove', touch, { signal, passive: true })
    root.addEventListener('pointerdown', touch, { signal, passive: true })
  }
  return {
    paint,
    close() {
      controller.abort()
      clearTimeout(timer)
      for (const observer of registry.observers) { try { observer.disconnect() } catch {} }
      registry.observers.clear()
      for (const ctx of registry.audio) { void ctx.close().catch(() => {}) }
      registry.audio.clear()
      try { for (const animation of root.getAnimations({ subtree: true })) animation.cancel() } catch {}
      shadow.querySelectorAll('canvas').forEach((canvas) => { canvas.width = 0; canvas.height = 0 })
      shadow.querySelectorAll('video, audio').forEach((media) => { const el = media as HTMLMediaElement; el.pause(); el.removeAttribute('src'); el.load() })
      shadow.adoptedStyleSheets = []
      shadow.replaceChildren()
    },
  }
}
