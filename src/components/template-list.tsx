'use client'
import { Suspense } from 'react'
import type { Card } from '../lib/types'
import { useAddress } from '../lib/use-address'
import { Cards } from './cards'
import { Entered } from './entered'
import { PAGE_SIZE, Paged, pageOf, readPage, writePage } from './pager'

export function TemplateList({ cards }: { cards: Card[] }) {
  return (
    <Suspense fallback={<List cards={cards} page={1} onPage={() => {}} />}>
      <LinkedList cards={cards} />
    </Suspense>
  )
}
function LinkedList({ cards }: { cards: Card[] }) {
  const { params, write } = useAddress()
  return (
    <>
      <List cards={cards} page={readPage(params)} onPage={(page) => write({ page: writePage(page) })} />
      <Entered />
    </>
  )
}
function List({ cards, page: wanted, onPage }: { cards: Card[]; page: number; onPage: (page: number) => void }) {
  const { page, pages, items } = pageOf(cards, wanted)
  return (
    <Paged page={page} pages={pages} onPage={onPage} status={<p className="text-sm text-ink2">{cards.length} template</p>}>
      <Cards items={items} reelItems={cards} reelOffset={(page - 1) * PAGE_SIZE} />
    </Paged>
  )
}
