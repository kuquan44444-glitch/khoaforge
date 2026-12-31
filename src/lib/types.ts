// The records in src/data. tests/data.test.ts checks every file against these shapes.
export interface Overview {
  purpose: string
  features: string[]
  usage: string
  customization: string
  responsive: string
  technologies: string[]
}
export interface LibraryRecord {
  id: string
  slug: string
  name: string
  category: string
  tags: string[]
  author: string
  description: string
  createdAt: string
  likes: number
  featured: boolean
  html: string
  css: string
  javascript: string
  overview: Overview
  // Migrated designs keep the original English name/description; name/description are Vietnamese.
  nameEn?: string
  descriptionEn?: string
  hot?: boolean
}
// A design as the pages use it. Saved designs of earlier versions have IDs that start with "local-".
export interface Item extends LibraryRecord {
  template?: boolean
  published?: boolean
}
// What a card shows. The markup of a design is loaded separately.
export type Card = Pick<Item, 'id' | 'name' | 'category' | 'description' | 'tags' | 'featured' | 'likes' | 'createdAt' | 'template' | 'nameEn' | 'descriptionEn' | 'hot'>

export type ThemeColor = 'bg' | 'stage' | 'raise' | 'hover' | 'ink' | 'ink2' | 'line' | 'tone'
export interface SiteTheme {
  id: string
  name: string
  description: string
  light: boolean
  colors: Record<ThemeColor, string>
}
export interface IconRecord {
  name: string
  category: string
  path: string
}
export type BadgeRow = [name: string, label: string, logo?: string, color?: string]
