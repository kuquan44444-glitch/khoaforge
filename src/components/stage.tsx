'use client'
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as Pointer } from 'react'
import { flushSync } from 'react-dom'
import { observeStage, previewPicture } from '../lib/previews'
import { hueVars, playDemo } from '../lib/demo-player'
import { isLocal } from '../lib/routes'
import { useMode } from '../lib/themes'
import type { DesignComponent } from './design'

// A pointer that only passes by starts nothing.
const LINGER = 90

// Each design gets its own placeholder gradient (same id, same colours on every visit), painted
// under the picture and the live design so a card is never a white box while either is on its way.
// The stylesheet picks the light or dark strength of these hues.
function placeholder(id: string): CSSProperties {
  let hash = 0
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0
  const hue = hash % 360
  return {
    '--ph-hue': hue,
    '--ph-hue2': (hue + 48) % 360,
    '--ph-angle': `${115 + (hash % 70)}deg`,
  } as CSSProperties
}

// A thumbnail of a design. It is a picture, see scripts/build-pictures.ts, until someone points at it
// or taps it. Then the design itself takes over. Designs that were made in this browser have no
// picture, and one that does not load, such as without a connection, is no loss either.
export function Stage({ id, mode: ownMode }: { id: string; mode?: 'light' | 'dark' }) {
  const stage = useRef<HTMLDivElement>(null)
  const pictured = !isLocal(id)
  const [, setWanted] = useState(false)
  // Keyed by picture, so a card reused for another design starts clean. A picture stays invisible
  // until it has loaded (no broken-image icon, no white flash), and one that fails is dropped
  // altogether, leaving the placeholder gradient until the live design mounts.
  const [loaded, setLoaded] = useState<ReadonlySet<string>>(() => new Set())
  const [broken, setBroken] = useState<ReadonlySet<string>>(() => new Set())
  const [retry, setRetry] = useState<ReadonlySet<string>>(() => new Set())
  const [liveReady, setLiveReady] = useState(false)
  const mark = (set: typeof setLoaded, picture: string) =>
    set((seen) => (seen.has(picture) ? seen : new Set(seen).add(picture)))
  const [Design, setDesign] = useState<DesignComponent | null>(null)
  const siteMode = useMode()
  const mode = ownMode ?? siteMode
  // Cards in view play by themselves (capped in lib/previews); a tap only prioritizes this one.
  useEffect(() => {
    return observeStage(stage.current!, id, (design) =>
      flushSync(() => {
        setDesign(() => design)
        if (!design) { setWanted(false); setLiveReady(false) }
      }),
    )
  }, [id])
  // Keep the poster up until the live design has painted two frames, then crossfade.
  useEffect(() => {
    if (!Design) return
    let second = 0
    let timer: ReturnType<typeof setTimeout> | undefined
    const first = requestAnimationFrame(() => { second = requestAnimationFrame(() => { timer = setTimeout(() => setLiveReady(true), 900) }) })
    return () => { cancelAnimationFrame(first); cancelAnimationFrame(second); clearTimeout(timer) }
  }, [Design])

  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const pointer = useRef<PointerEvent>(null)
  const down = useRef<{ x: number; y: number; id: number } | null>(null)
  useEffect(() => () => clearTimeout(timer.current), [])
  // Lucian demo: ghost cursor plays the design's own @demo steps while it is live.
  useEffect(() => {
    if (!Design || !stage.current) return
    return playDemo(stage.current, id)
  }, [Design, id])
  // The design hears of the pointer that woke it, and does not wait for the next move.
  useEffect(() => {
    const page = Design && stage.current!.querySelector('.mini')?.shadowRoot?.firstElementChild
    if (!page || !pointer.current) return
    const { clientX, clientY, pointerType } = pointer.current
    page.dispatchEvent(new PointerEvent('pointermove', { clientX, clientY, pointerType }))
  }, [Design])
  const events = {
    // React does not report pointerenter when a new list puts this card below a resting pointer.
    onPointerOver(e: Pointer) {
      clearTimeout(timer.current)
      if (e.pointerType !== 'touch') timer.current = setTimeout(() => setWanted(true), LINGER)
    },
    onPointerMove: (e: Pointer) => void (pointer.current = e.nativeEvent),
    onPointerLeave(e: Pointer) {
      clearTimeout(timer.current)
      if (e.pointerType !== 'touch') pointer.current = null
    },
    onPointerDown(e: Pointer) {
      down.current = { x: e.clientX, y: e.clientY, id: e.pointerId }
    },
    // A finger that scrolls or pinches to zoom must not wake the live design.
    onPointerUp(e: Pointer) {
      const start = down.current
      down.current = null
      if (!e.isPrimary || (start && (start.id !== e.pointerId || Math.hypot(e.clientX - start.x, e.clientY - start.y) > 12))) return
      pointer.current = e.nativeEvent
      setWanted(true)
    },
    onPointerCancel() {
      down.current = null
    },
  }
  return (
    <div className={'stage' + (pictured ? ' is-poster' : '') + (Design ? ' has-live' : '') + (liveReady ? ' is-live-ready' : '')} ref={stage} data-preview={id} data-mode={ownMode} style={{ ...placeholder(id), ...hueVars(id) }} {...(pictured && !Design && events)}>
      <span className="stage-placeholder" aria-hidden="true" />
      {/* The style sheet shows the one for the theme, and the browser does not load the other. */}
      {pictured &&
        ['dark', 'light']
          .filter((shade) => !broken.has(`${id}:${shade}`))
          .map((shade) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              className={'picture picture-' + shade + (loaded.has(`${id}:${shade}`) ? ' is-loaded' : '')}
              src={previewPicture(id, shade) + (retry.has(`${id}:${shade}`) ? '?retry=1' : '')}
              alt=""
              width={640}
              height={444}
              loading="eager" fetchPriority="low"
              decoding="async"
              draggable={false}
              onLoad={() => mark(setLoaded, `${id}:${shade}`)}
              onError={() => {
                const key = `${id}:${shade}`
                if (!retry.has(key)) setTimeout(() => mark(setRetry, key), 800)
                else mark(setBroken, key)
              }}
              ref={(picture) => {
                // It can finish, or fail, before React listens.
                if (!picture?.complete) return
                if (picture.naturalWidth) mark(setLoaded, `${id}:${shade}`)
                else if (picture.currentSrc) mark(setBroken, `${id}:${shade}`)
              }}
              key={`${id}:${shade}`}
            />
          ))}
      {Design && <Design mode={mode} className="mini" />}
    </div>
  )
}
