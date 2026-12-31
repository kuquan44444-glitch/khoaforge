import groups from '../data/categories.json'
import { ALL_COMPONENTS as components } from '../data/all-components'
import templates from '../data/templates.json'
import type { Card, Item, LibraryRecord } from './types.ts'

// Used by server components at build time. Pages in the browser use ./library.ts instead.
export const COMPONENTS = components as LibraryRecord[]
export const TEMPLATES = (templates as LibraryRecord[]).map((v): Item => ({ ...v, template: true }))
export const ALL: Item[] = [...COMPONENTS, ...TEMPLATES]
export const GROUPS = Object.entries(groups)
export const CATEGORIES = GROUPS.flatMap(([, names]) => names)

export const toCard = ({ id, name, category, description, tags, featured, likes, createdAt, template, nameEn, descriptionEn, hot }: Item): Card => ({
  id, name, category, description, tags, featured, likes, createdAt, nameEn, descriptionEn, hot, ...(template && { template }),
})
export function related(item: Item) {
  return ALL.filter((v) => v.id !== item.id && (v.category === item.category || v.tags.some((t) => item.tags.includes(t))))
    .sort((a, b) => Number(b.category === item.category) - Number(a.category === item.category))
    .slice(0, 4)
    .map(toCard)
}
