'use client'
/* Lucian UX/UI Prompt gallery — MIT License, Copyright (c) 2026 Seokwoooo.
   Cấu trúc ô .g-tile/.g-stage/.g-tile-top/.g-info/.g-acts di trú nguyên văn từ
   github.com/Seokwoooo/lucian-uxui-prompt src/gallery/gallery.js makeTile.
   Chỉ đổi nhãn tiếng Việt + nối dữ liệu KhoSkill; preview giữ tối ưu cũ
   (ảnh tĩnh, chạm mới live, trần preview sống ở lib/previews). */
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { useGuest } from '../lib/account/account'
import { rememberPage } from '../lib/account/return'
import { bundle } from '../lib/document'
import { copy, notify, toast } from '../lib/feedback'
import { findItem, loadLibrary } from '../lib/library'
import { itemPath } from '../lib/routes'
import { useMode, type Mode } from '../lib/themes'
import type { Card } from '../lib/types'
import { save, useUserData } from '../lib/user-data'
import { categoryLabel, useLang, useText } from '../lib/lang'
import { G, GICON, promptOf, Reel } from './reel'
import { Stage } from './stage'
import { hueVars } from '../lib/demo-player'

type Pick = 'prompt' | 'code'

function Tile({ item, onOpen }: { item: Card; onOpen: () => void }) {
  const router = useRouter()
  const guest = useGuest()
  const user = useUserData()
  const siteMode = useMode()
  const { lang } = useLang()
  const tx = useText()
  const name = lang === 'en' && item.nameEn ? item.nameEn : item.name
  const [stageMode, setStageMode] = useState<Mode | null>(null)
  const [pick, setPick] = useState<Pick>('prompt')
  const [copied, setCopied] = useState(false)
  const saved = !guest && user.saves.includes(item.id)
  const href = itemPath(item)
  async function doCopy() {
    if (pick === 'prompt') await copy(promptOf(item), 'Đã sao chép prompt')
    else {
      await loadLibrary()
      const full = findItem(item.id)
      if (full) await copy(bundle(full)['Full Code'])
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 1600)
  }
  function toggleSave() {
    if (guest) {
      toast('Đăng nhập để lưu mẫu')
      rememberPage()
      router.push('/login/')
      return
    }
    save('saves', saved ? user.saves.filter((x) => x !== item.id) : [...user.saves, item.id])
    notify((saved ? 'Đã bỏ lưu ' : 'Đã lưu ') + item.name)
  }
  return (
    <article className="g-tile" data-stage={stageMode ?? undefined} style={hueVars(item.id)}>
      <div className="g-stage" data-theme={stageMode ?? undefined}>
        <Stage id={item.id} mode={stageMode ?? undefined} />
      </div>
      <div className="g-tile-top">
        {(item.hot || (item.featured && item.createdAt >= '2026-12-25')) && (
          <em className="g-new" aria-hidden="true">
            {item.hot ? 'HOT' : 'NEW'}
          </em>
        )}
        <span className="g-tile-tools">
          <button className="g-ic g-exp" type="button" aria-label={'Xem toàn màn hình ' + name} onClick={onOpen}>
            <G svg={GICON.open} />
          </button>
          <button
            className="g-ic g-tt"
            type="button"
            aria-label="Xem ô này ở nền sáng / tối"
            onClick={() => setStageMode((stageMode ?? siteMode) === 'dark' ? 'light' : 'dark')}
          >
            <G svg={GICON.sun} />
            <G svg={GICON.moon} />
          </button>
        </span>
      </div>
      <div className="g-info">
        <div className="g-cap">
          <a className="g-cap-t" href={href}>
            <span>{name}</span>
          </a>
          <p className="g-cap-s">
            {categoryLabel(item.category, lang)}
          </p>
        </div>
        <button className="g-ic g-save" type="button" aria-label={'Lưu ' + name} aria-pressed={saved} onClick={toggleSave}>
          <G svg={GICON.mark} />
        </button>
      </div>
      <div className="g-acts">
        <div className="g-pick" role="radiogroup" aria-label="Chọn nội dung sao chép">
          <button
            className="g-pk"
            type="button"
            role="radio"
            aria-checked={pick === 'prompt'}
            aria-label="Prompt"
            onClick={() => setPick('prompt')}
          >
            <G svg={GICON.prompt} />
          </button>
          <button
            className="g-pk"
            type="button"
            role="radio"
            aria-checked={pick === 'code'}
            aria-label={tx('code')}
            onClick={() => setPick('code')}
          >
            <G svg={GICON.codeTag} />
          </button>
        </div>
        <button className="g-pick-t" type="button" tabIndex={-1} aria-hidden="true" onClick={doCopy}>
          <span>{tx(pick === 'prompt' ? 'copyPrompt' : 'copyCode')}</span>
        </button>
        <button className={'g-cb' + (copied ? ' is-copied' : '')} type="button" onClick={doCopy}>
          <G svg={GICON.copy.replace('<svg ', '<svg class="g-icn" ')} />
          <G svg={GICON.ok} />
          <span>{copied ? tx('copied') : tx('copy')}</span>
        </button>
      </div>
    </article>
  )
}
// `items` is the grid page on show. The full view browses `reelItems` — the
// whole category/filter list the page was cut from — starting at the tapped
// tile's place in that list (`reelOffset` + its index on the page). Without
// them the reel simply browses the grid list itself (home sections, related).
export function Cards({ items, reelItems, reelOffset = 0, ensureReel }: { items: Card[]; reelItems?: Card[]; reelOffset?: number; ensureReel?: () => Promise<Card[] | null> }) {
  const [reelAt, setReelAt] = useState<number | null>(null)
  const [reelList, setReelList] = useState<Card[] | null>(null)
  const tx = useText()
  if (!items.length) return <p className="box text-center text-ink2">{tx('noMatch')}</p>
  return (
    <>
      <div className="g-grid">
        {items.map((item, i) => (
          <Tile key={item.id} item={item} onOpen={async () => { const full = ensureReel ? await ensureReel() : null; setReelList(full); setReelAt(full ? Math.max(0, full.findIndex((v) => v.id === item.id)) : reelOffset + i) }} />
        ))}
      </div>
      {reelAt !== null && <Reel items={reelList ?? reelItems ?? items} start={reelAt} onClose={() => setReelAt(null)} />}
    </>
  )
}
