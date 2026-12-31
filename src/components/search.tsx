'use client'
import { useRouter } from 'next/navigation'
import { useDeferredValue, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { matches, useLibrary } from '../lib/library'
import { startPageLoad } from '../lib/page-load'
import { itemPath } from '../lib/routes'
import type { Item } from '../lib/types'
import { save, useUserData } from '../lib/user-data'
import { IconButton } from './button'
import { Icon } from './icon'
import { categoryLabel, useLang } from '../lib/lang'
import { closeModal, Modal } from './modal'
import { Link } from './link'
import { RowsSkeleton } from './skeleton'

export function Search({ onClose }: { onClose: () => void }) {
  const { lang } = useLang()
  const router = useRouter()
  const library = useLibrary()
  const user = useUserData()
  const [query, setQuery] = useState('')
  const [index, setIndex] = useState(0)
  const [limit, setLimit] = useState(40)
  const field = useRef<HTMLInputElement>(null)
  const results = useRef<HTMLDivElement>(null)
  const shown = useDeferredValue(query)
  const own = user.items.filter((v) => v.published)
  const list = library ? [...own, ...library.values()].filter((v) => matches(v, shown, library)) : []
  const chosen = list[index]
  useEffect(() => {
    // Newer browsers return a promise here, which React would take for a cleanup function.
    void results.current?.querySelector('.chosen')?.scrollIntoView({ block: 'nearest' })
  }, [chosen])

  function type(text: string) {
    setQuery(text)
    setIndex(0)
    setLimit(40)
    field.current?.focus()
  }
  function remember(item: Item) {
    const term = query.trim().slice(0, 90) || item.name
    save('recent', [term, ...user.recent.filter((q) => q !== term)].slice(0, 5))
    closeModal()
  }
  function onKeyDown(e: KeyboardEvent) {
    if (!['ArrowDown', 'ArrowUp', 'Enter'].includes(e.key) || e.nativeEvent.isComposing) return
    e.preventDefault()
    if (!list.length) return
    if (e.key === 'Enter') {
      remember(chosen)
      startPageLoad(itemPath(chosen), chosen.name)
      router.push(itemPath(chosen))
    } else {
      const next = (index + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length
      setIndex(next)
      if (next >= limit) setLimit(next + 40)
    }
  }
  return (
    <Modal label="Tìm kiếm" onClose={onClose}>
      <div className="flex items-center gap-3">
        <Icon name="search" size={22} />
        <input
          type="search"
          ref={field}
          className="grow min-w-0 py-3"
          placeholder="Tìm component, template, tác giả…"
          aria-label="Tìm kiếm"
          data-autofocus
          value={query}
          onChange={(e) => type(e.target.value)}
          onKeyDown={onKeyDown}
        />
        <IconButton icon="close" label="Đóng" data-do="close" onClick={closeModal} />
      </div>
      {!query && user.recent.length > 0 && (
        <div className="my-3 flex gap-2 items-center flex-wrap" id="history">
          <Icon name="clock" size={16} />
          {user.recent.map((q) => (
            <button type="button" className="chip truncate max-w-48" key={q} onClick={() => type(q)}>
              {q}
            </button>
          ))}
          <IconButton
            icon="trash"
            label="Xóa lịch sử"
            onClick={() => {
              save('recent', [])
              field.current?.focus()
            }}
          />
        </div>
      )}
      <div id="matches" ref={results}>
        {list.slice(0, limit).map((v, i) => (
          <Link className={'result' + (i === index ? ' chosen' : '')} href={itemPath(v)} key={v.id} onClick={() => remember(v)}>
            <Icon name={v.template ? 'layers' : 'grid'} />
            <span>
              {lang === 'en' && v.nameEn ? v.nameEn : v.name}
              <small>
                {categoryLabel(v.category, lang)}
              </small>
            </span>
          </Link>
        ))}
        {list.length > limit && <button type="button" className="pill pill-main mt-4" onClick={() => setLimit(limit + 40)}>Xem thêm ({list.length - limit})</button>}
        {!list.length && (library ? <p className="p-5">Không tìm thấy kết quả.</p> : <RowsSkeleton />)}
      </div>
      <div className="sr-only" role="status">
        {chosen ? `${index + 1} / ${list.length} · ${chosen.name}` : library ? 'Không tìm thấy kết quả.' : 'Đang tải…'}
      </div>
      <p className="mt-3 text-xs text-ink2">↑ ↓ Di chuyển　 Enter Mở　 Esc Đóng</p>
    </Modal>
  )
}
