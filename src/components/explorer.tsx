'use client'
import { Suspense, useDeferredValue, useMemo } from 'react'
import { loadLibrary, matches, useLibrary } from '../lib/library'
import { slug } from '../lib/text'
import { byName, newest, popular } from '../lib/sort'
import type { Card } from '../lib/types'
import { useAddress } from '../lib/use-address'
import { useHydrated } from '../lib/store'
import { useUserData } from '../lib/user-data'
import { Cards } from './cards'
import { Entered } from './entered'
import { Icon } from './icon'
import { Link } from './link'
import { PAGE_SIZE, Paged, pageOf, readPage, writePage } from './pager'
import { Select, toOptions } from './select'
import { CardsSkeleton } from './skeleton'
import { categoryLabel, useLang, useText } from '../lib/lang'

interface ExplorerProps {
  cards: Card[]
  // The category of the page, or nothing for all of them.
  category?: string
  categories?: string[]
  bookmarks?: boolean
}
interface Filters {
  q: string
  category: string
  tag: string
  sort: string
  featured: string
}
const SORTS = { popular, newest, name: byName }
const SORT_NAMES = [['popular', 'Popular'], ['newest', 'Newest'], ['name', 'Name A–Z']] as const
const distinct = (values: string[]) => toOptions([...new Set(values)].sort())

// The static page has no query. It shows the plain list until the browser reads the address.
export function Explorer(props: ExplorerProps) {
  const plain = { q: '', category: props.category ?? '', tag: '', sort: 'popular', featured: '' }
  return (
    <Suspense fallback={<List {...props} filters={plain} change={() => {}} page={1} onPage={() => {}} />}>
      <FilteredList {...props} />
    </Suspense>
  )
}
function FilteredList(props: ExplorerProps) {
  const { path, params, write } = useAddress()
  const inPath = path.split('/')[2]
  const read = (name: string) => params.get(name) ?? ''
  const names = new Set(props.categories ?? props.cards.map((v) => v.category))
  const filters: Filters = {
    q: read('q'),
    category: [...names].find((name) => slug(name) === inPath) ?? read('category'),
    tag: read('tag'),
    sort: read('sort') in SORTS ? read('sort') : 'popular',
    featured: params.has('featured') ? 'on' : '',
  }
  // Other filters give another list, which starts at its first page.
  function change(part: Partial<Filters>, page = 1) {
    const { category, ...rest } = { ...filters, ...part, page: writePage(page) }
    // The usual order needs no mention in the address.
    if (rest.sort === 'popular') rest.sort = ''
    if (props.bookmarks) write({ category, ...rest })
    else write(rest, '/components' + (category ? '/' + slug(category) : ''))
  }
  return (
    <>
      <List {...props} filters={filters} change={change} page={readPage(params)} onPage={(page) => change({}, page)} />
      <Entered />
    </>
  )
}

interface ListProps extends ExplorerProps {
  filters: Filters
  change: (part: Partial<Filters>) => void
  page: number
  onPage: (page: number) => void
}
function List({ cards, categories, bookmarks, filters, change, page: wanted, onPage }: ListProps) {
  const { lang } = useLang()
  const tx = useText()
  // Only a search reads the descriptions. The cards have everything else.
  const library = useLibrary(bookmarks || !!filters.q)
  const { items, saves } = useUserData()
  const ready = useHydrated()
  const q = useDeferredValue(filters.q)
  const { category, tag, sort, featured } = filters
  const all = useMemo(() => {
    const list = [...items.filter((v) => bookmarks || (v.published && !v.template)), ...cards]
    return bookmarks ? list.filter((v) => saves.includes(v.id)) : list
  }, [cards, items, saves, bookmarks])
  const shown = useMemo(
    () =>
      all
        .filter((v) => (!category || v.category === category) && (!tag || v.tags.includes(tag)) && (!featured || v.featured) && matches(v, q, library))
        .sort(SORTS[sort as keyof typeof SORTS]),
    [all, category, tag, sort, featured, q, library],
  )
  const known = ready || !bookmarks
  const { page, pages, items: visible } = pageOf(shown, wanted)
  return (
    <>
      <form className="filters" id="filters" onSubmit={(e) => e.preventDefault()}>
        <input type="search" name="q" aria-label="Tìm mẫu" placeholder={tx('search')} onFocus={() => void loadLibrary().catch(console.error)} value={filters.q} onChange={(e) => change({ q: e.target.value })} />
        <Select
          name="category"
          label="Danh mục"
          value={category}
          options={[['', tx('allCategories')], ...distinct(categories ?? all.map((v) => v.category)).map(([v]) => [v, categoryLabel(v, lang)] as [string, string])]}
          onChange={(value) => change({ category: value })}
        />
        <Select
          name="tag"
          label="Tag"
          value={tag}
          options={[['', 'Tất cả tags'], ...distinct(all.flatMap((v) => v.tags))]}
          onChange={(value) => change({ tag: value })}
        />
        <Select name="sort" label="Sắp xếp" value={sort} options={SORT_NAMES.map(([v]) => [v, tx(v === 'popular' ? 'sortPopular' : v === 'newest' ? 'sortNewest' : 'sortName')] as [string, string])} onChange={(value) => change({ sort: value })} />
        <label className="featured-filter">
          <input type="checkbox" name="featured" checked={!!featured} onChange={(e) => change({ featured: e.target.checked ? 'on' : '' })} />
          <Icon name="star" size={18} />
          {tx('featuredOnly')}
        </label>
      </form>
      <Paged
        page={page}
        pages={known ? pages : 0}
        onPage={onPage}
        status={
          <p id="total" role="status" className="text-sm text-ink2">
            {known ? `${shown.length} / ${all.length} ${tx('results')}` : ' '}
          </p>
        }
      >
        <div id="results">
          {known ? <Cards items={visible} reelItems={shown} reelOffset={(page - 1) * PAGE_SIZE} /> : <CardsSkeleton count={4} />}
          {ready && !shown.length && (
            <Link className="pill pill-main mt-4" href="/components/">
              Khám phá tất cả
            </Link>
          )}
        </div>
      </Paged>
    </>
  )
}
