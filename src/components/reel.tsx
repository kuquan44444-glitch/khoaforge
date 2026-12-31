'use client'
/* Lucian UX/UI Prompt gallery — MIT License, Copyright (c) 2026 Seokwoooo.
   Cấu trúc .g-reel/.g-slide/.g-hud/.g-rail và icon di trú nguyên văn từ
   github.com/Seokwoooo/lucian-uxui-prompt (src/gallery/gallery.js fillSlide/slideMeta,
   src/gallery/index.html #reel/#hud). Chỉ đổi nhãn tiếng Việt + nối dữ liệu KhoSkill:
   slide hiện tại mới mount live preview (1 mẫu chạy), đóng là dừng. */
import { useCallback, useEffect, useRef, useState } from 'react'
import { bundle } from '../lib/document'
import { copy } from '../lib/feedback'
import { findItem, loadLibrary } from '../lib/library'
import { itemPath } from '../lib/routes'
import { setTheme, useMode } from '../lib/themes'
import type { Card, Item } from '../lib/types'
import { Preview } from './preview'
import { categoryLabel, useLang, useText } from '../lib/lang'

export const GICON = {
  open: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5h5v5M10 19H5v-5M19 5l-6 6M5 19l6-6"/></svg>',
  prompt:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 6h14M5 12h8M5 18h5"/><path d="M17.5 13.2l.9 2.2 2.2.9-2.2.9-.9 2.2-.9-2.2-2.2-.9 2.2-.9z"/></svg>',
  copy: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6.5A2.5 2.5 0 0 0 13.5 4h-7A2.5 2.5 0 0 0 4 6.5v7A2.5 2.5 0 0 0 6.5 16H8"/></svg>',
  code: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10.5l5 5 5-5M5 19.5h14"/></svg>',
  codeTag: '<svg class="g-icn" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 8l-4 4 4 4M16 8l4 4-4 4M13.6 5.5l-3.2 13"/></svg>',
  ok: '<svg class="g-ok" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7"/></svg>',
  mark: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5h10a1 1 0 0 1 1 1v14l-6-3.8-6 3.8v-14a1 1 0 0 1 1-1z"/></svg>',
  sun: '<svg class="g-tt-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.6"/><path d="M12 3.5v1.8M12 18.7v1.8M3.5 12h1.8M18.7 12h1.8M6 6l1.3 1.3M16.7 16.7L18 18M6 18l1.3-1.3M16.7 7.3L18 6"/></svg>',
  moon: '<svg class="g-tt-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 14.2A7.5 7.5 0 0 1 9.8 5a7.5 7.5 0 1 0 9.2 9.2z"/></svg>',
  hand: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V10m0-1.5a1.5 1.5 0 0 1 3 0V11m0-1a1.5 1.5 0 0 1 3 0v4.5A5.5 5.5 0 0 1 12.5 20h-1a5 5 0 0 1-4-2l-2.6-3.6a1.4 1.4 0 0 1 2.2-1.7L9 14"/></svg>',
}
export const G = ({ svg }: { svg: string }) => <span dangerouslySetInnerHTML={{ __html: svg }} style={{ display: 'contents' }} />

export function promptOf(item: Card) {
  return [
    `Dựng lại mẫu giao diện "${item.name}" (${item.category}) cho web của tôi.`,
    item.description,
    item.tags.length ? `Từ khóa: ${item.tags.join(', ')}.` : '',
    'Yêu cầu: HTML/CSS/JS tự chứa, responsive điện thoại và máy tính, có trạng thái sáng/tối, chuyển động mượt, chữ tiếng Việt.',
  ]
    .filter(Boolean)
    .join('\n')
}
async function fullCode(id: string) {
  await loadLibrary()
  const item = findItem(id)
  return item ? bundle(item)['Full Code'] : ''
}
const hue = (id: string, salt: number) => {
  let h = salt
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 360
  return `hsl(${h} 85% 68%)`
}

export function Reel({ items, start, onClose }: { items: Card[]; start: number; onClose: () => void }) {
  const { lang } = useLang()
  const tx = useText()
  const reel = useRef<HTMLDivElement>(null)
  const [cur, setCur] = useState(start)
  const [live, setLive] = useState<Item | null>(null)
  const mode = useMode()
  const goTo = useCallback(
    (p: number, smooth = true) => {
      const next = Math.max(0, Math.min(items.length - 1, p))
      reel.current?.scrollTo({ top: next * reel.current.clientHeight, behavior: smooth ? 'smooth' : 'auto' })
      if (!smooth) setCur(next)
    },
    [items.length],
  )
  useEffect(() => {
    document.body.dataset.view = 'reel'
    reel.current?.scrollTo({ top: start * reel.current.clientHeight })
    return () => {
      delete document.body.dataset.view
    }
  }, [start, goTo])
  useEffect(() => {
    let on = true
    loadLibrary().then(() => on && setLive(findItem(items[cur].id) ?? null))
    return () => {
      on = false
    }
  }, [cur, items])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      else if (['ArrowDown', 'PageDown', 'j'].includes(e.key) || (e.key === ' ' && !e.shiftKey)) {
        e.preventDefault()
        goTo(cur + 1)
      } else if (['ArrowUp', 'PageUp', 'k'].includes(e.key) || (e.key === ' ' && e.shiftKey)) {
        e.preventDefault()
        goTo(cur - 1)
      } else if (e.key === 'Home') goTo(0)
      else if (e.key === 'End') goTo(items.length - 1)
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [cur, goTo, items.length, onClose])
  const item = items[cur]
  return (
    <>
      <div
        className="g-reel"
        ref={reel}
        role="region"
        aria-label="Xem mẫu toàn màn hình"
        onScroll={(e) => {
          const el = e.currentTarget
          const p = Math.round(el.scrollTop / (el.clientHeight || 1))
          if (p !== cur && p >= 0 && p < items.length) setCur(p)
        }}
      >
        {items.map((it, p) => (
          <section
            className={'g-slide' + (p === cur ? ' is-on' : '')}
            key={it.id}
            aria-label={it.name}
            style={{ '--h': hue(it.id, 210), '--h2': hue(it.id, 40) } as React.CSSProperties}
          >
            {Math.abs(p - cur) <= 1 && (
              <>
                <div className="g-slide-bg" aria-hidden="true" />
                <div className="g-slide-stage">
                  {p === cur && live?.id === it.id && <Preview item={live} mode={mode} />}
                </div>
                <div className="g-slide-meta">
                  <p className="g-slide-kick">
                    <b>{String(p + 1).padStart(3, '0')}</b> · {categoryLabel(it.category, lang)}
                    {(it.hot || (it.featured && it.createdAt >= '2026-12-25')) && <em className="g-new">{it.hot ? 'HOT' : 'NEW'}</em>}
                  </p>
                  <h2 className="g-slide-t">{lang === 'en' && it.nameEn ? it.nameEn : it.name}</h2>
                  <p className="g-slide-s">{lang === 'en' && it.descriptionEn ? it.descriptionEn : it.description}</p>
                  <p className="g-slide-hint">
                    <G svg={GICON.hand} />
                    <span>Vuốt hoặc dùng phím mũi tên để chuyển mẫu</span>
                  </p>
                </div>
                <div className="g-rail">
                  <button className="g-rb" type="button" onClick={() => copy(promptOf(it), 'Đã sao chép prompt')}>
                    <i>
                      <G svg={GICON.prompt} />
                    </i>
                    <span>Prompt</span>
                  </button>
                  <button
                    className="g-rb"
                    type="button"
                    onClick={async () => copy(await fullCode(it.id))}
                  >
                    <i>
                      <G svg={GICON.copy} />
                    </i>
                    <span>{tx('copyCodeShort')}</span>
                  </button>
                  <a className="g-rb" href={itemPath(it)}>
                    <i>
                      <G svg={GICON.code} />
                    </i>
                    <span>{tx('detail')}</span>
                  </a>
                </div>
              </>
            )}
          </section>
        ))}
      </div>
      <nav className="g-hud" aria-label="Công cụ xem toàn màn hình">
        <button className="g-hud-b" type="button" aria-label="Quay lại lưới mẫu" onClick={onClose}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <rect x="4" y="4" width="6.5" height="6.5" rx="1.6" />
            <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6" />
            <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6" />
            <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6" />
          </svg>
          <span>{tx('grid')}</span>
        </button>
        <div className="g-prog" aria-live="polite">
          <span>{String(cur + 1).padStart(3, '0')}</span>
          <i>
            <b style={{ '--p': ((cur + 1) / items.length).toFixed(4) } as React.CSSProperties} />
          </i>
          <span>{String(items.length).padStart(3, '0')}</span>
        </div>
        <div className="g-hud-r">
          <button
            className="g-hud-b g-hud-ic g-hud-theme"
            type="button"
            aria-label="Chuyển sáng / tối"
            onClick={() => setTheme(mode === 'dark' ? 'light' : 'dark')}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="7.5" />
              <path d="M12 4.5a7.5 7.5 0 0 1 0 15z" fill="currentColor" />
            </svg>
          </button>
        </div>
      </nav>
      <span hidden>{item.id}</span>
    </>
  )
}
