'use client'
import { useEffect, useLayoutEffect, useRef, useState, type ComponentProps } from 'react'
import { previewDocument, SANDBOX, type Source } from '../lib/document'
import type { Mode } from '../lib/themes'
import type { DeviceSize } from '../lib/user-data'
import { Button } from './button'

interface PreviewProps extends ComponentProps<'iframe'> {
  item: Source
  mode?: Mode
  // Float on the reel glow: no opaque page colour behind the design (its own still wins).
  clear?: boolean
}
// A design running in its sandbox. It starts again when the design or the theme changes.
export function Preview({ item, mode, clear, className = 'live', ref, ...props }: PreviewProps) {
  const own = useRef<HTMLIFrameElement>(null)
  const { id, name, html, css, javascript } = item
  useEffect(() => {
    own.current!.srcdoc = previewDocument(
      { id, name, html, css, javascript },
      mode,
      clear ? '<style>html,html>body{background:transparent}</style>' : '',
    )
  }, [id, name, html, css, javascript, mode, clear])
  return (
    <iframe
      ref={(frame) => {
        own.current = frame
        if (typeof ref === 'function') return ref(frame)
        if (ref) ref.current = frame
      }}
      sandbox={SANDBOX}
      referrerPolicy="no-referrer"
      className={className}
      title={name}
      {...props}
    />
  )
}

// A preview laid out at a real device width, then scaled to fit the column.
const DEVICES = {
  desktop: { label: 'Desktop', width: 1280, height: 800 },
  tablet: { label: 'Tablet', width: 820, height: 1100 },
  mobile: { label: 'Phone', width: 390, height: 780 },
}
const pixels = (style: CSSStyleDeclaration, ...names: ('paddingLeft' | 'paddingRight' | 'borderLeftWidth' | 'borderRightWidth')[]) =>
  names.reduce((sum, name) => sum + parseFloat(style[name]), 0)

export function DevicePreview({ size, ...props }: PreviewProps & { size: DeviceSize }) {
  const canvas = useRef<HTMLDivElement>(null)
  const device = useRef<HTMLDivElement>(null)
  const screen = useRef<HTMLDivElement>(null)
  const [loaded, setLoaded] = useState(false)
  useLayoutEffect(() => {
    const { width, height } = DEVICES[size]
    function fit() {
      const room = canvas.current!.clientWidth - pixels(getComputedStyle(canvas.current!), 'paddingLeft', 'paddingRight')
      if (room <= 0) return
      const space = room - pixels(getComputedStyle(device.current!), 'paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth')
      const factor = Math.min(1, space / width, Math.max(460, innerHeight * 0.78) / height)
      Object.assign(screen.current!.style, { width: width * factor + 'px', height: height * factor + 'px' })
      Object.assign(screen.current!.querySelector('iframe')!.style, { width: width + 'px', height: height + 'px', transform: `scale(${factor})` })
    }
    fit()
    const resize = new ResizeObserver(fit)
    resize.observe(canvas.current!)
    return () => resize.disconnect()
    // A restarted preview is a new frame without a size.
  }, [size, props.item.id])
  return (
    <div className="canvas" data-size={size} ref={canvas}>
      <div className="device" ref={device}>
        <div className="screen" data-loaded={loaded || undefined} ref={screen}>
          {/* An empty frame reports that it loaded, too. */}
          <Preview {...props} onLoad={(e) => e.currentTarget.srcdoc && setLoaded(true)} />
        </div>
      </div>
    </div>
  )
}
export function DeviceTabs({ size, onChange }: { size: DeviceSize; onChange: (size: DeviceSize) => void }) {
  return (
    <div className="sizes" role="group" aria-label="Thiết bị">
      {(Object.keys(DEVICES) as DeviceSize[]).map((key) => (
        <Button className="chip" icon={key} data-do={'size-' + key} aria-pressed={key === size} key={key} onClick={() => onChange(key)}>
          {DEVICES[key].label}
        </Button>
      ))}
    </div>
  )
}
