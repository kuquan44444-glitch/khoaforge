'use client'
import { useEffect, useRef, useState, type PointerEvent as Pointer } from 'react'
import { flushSync } from 'react-dom'
import { pictureExt } from '../lib/preview-size'
import { observeStage } from '../lib/previews'
import { BASE, isLocal } from '../lib/routes'
import { useMode } from '../lib/themes'
import type { DesignComponent } from './design'

// A pointer that only passes by starts nothing.
const LINGER = 90

// A thumbnail of a design. It is a picture, see scripts/build-pictures.ts, until someone points at it
// or taps it. Then the design itself takes over. Designs that were made in this browser have no
// picture, and one that does not load, such as without a connection, is no loss either.
export function Stage({ id, mode: ownMode }: { id: string; mode?: 'light' | 'dark' }) {
  const stage = useRef<HTMLDivElement>(null)
  const pictured = !isLocal(id)
  const [wanted, setWanted] = useState(false)
  const [broken, setBroken] = useState(false)
  const [Design, setDesign] = useState<DesignComponent | null>(null)
  const siteMode = useMode()
  const mode = ownMode ?? siteMode
  const live = wanted || broken || !pictured
  useEffect(() => {
    if (!live) return
    return observeStage(stage.current!, id, (design) =>
      flushSync(() => {
        setDesign(() => design)
        // Others are closer, so this one is a picture again.
        if (!design) setWanted(false)
      }),
    )
  }, [id, live])

  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const pointer = useRef<PointerEvent>(null)
  const down = useRef<{ x: number; y: number; id: number } | null>(null)
  useEffect(() => () => clearTimeout(timer.current), [])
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
    <div className="stage" ref={stage} data-preview={id} data-mode={ownMode} {...(pictured && !Design && events)}>
      {/* The style sheet shows the one for the theme, and the browser does not load the other. */}
      {pictured &&
        ['dark', 'light'].map((shade) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            className={'picture picture-' + shade}
            src={`${BASE}/previews/${id}-${shade}.${pictureExt(id)}`}
            alt=""
            width={640}
            height={444}
            loading="lazy"
            decoding="async"
            draggable={false}
            onError={() => setBroken(true)}
            ref={(picture) => {
              // It can fail before React listens.
              if (picture?.currentSrc && picture.complete && !picture.naturalWidth) setBroken(true)
            }}
            key={shade}
          />
        ))}
      {Design && <Design mode={mode} className="mini" />}
    </div>
  )
}
