import { useEffect } from 'react'
import { createStore, useStore } from './store.ts'
import { norm } from './text.ts'
import type { Card, Item, LibraryRecord } from './types.ts'
import { dropUnknownSaves, userData } from './user-data.ts'

// The markup of all designs is about 800 KB, so it loads after the page and only where it is needed.
const store = createStore<Map<string, Item> | null>(null)
let request: Promise<Map<string, Item>> | null = null
export function loadLibrary() {
  request ??= Promise.all([import('../data/all-components'), import('../data/templates.json')]).then(
    ([components, templates]) => {
      const items = [
        ...(components.ALL_COMPONENTS as LibraryRecord[]),
        ...(templates.default as LibraryRecord[]).map((v): Item => ({ ...v, template: true })),
      ]
      const library = new Map(items.map((v) => [v.id, v]))
      store.set(library)
      dropUnknownSaves(new Set(library.keys()))
      return library
    },
    (error) => {
      request = null
      throw error
    },
  )
  return request
}
export function useLibrary(wanted = true) {
  useEffect(() => {
    if (wanted) loadLibrary().catch(console.error)
  }, [wanted])
  return useStore(store, null)
}
export const findItem = (id: string) => store.get()?.get(id) ?? userData().items.find((v) => v.id === id)

export function matches(card: Card, query: string, library: Map<string, Item> | null) {
  const { overview } = library?.get(card.id) ?? (card as Partial<Item>)
  const text = [card.name, card.nameEn ?? '', card.category, card.description, card.descriptionEn ?? '', ...card.tags, ...Object.values(overview ?? {})]
  return norm(text.join(' ')).includes(norm(query.trim()))
}
