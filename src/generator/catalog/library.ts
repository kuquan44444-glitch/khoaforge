// The KhoaForge library as the Generator uses it: 82 templates and the 150 original components
// (the 480 migrated Lucian designs stay in the gallery; they would bloat this bundle), 30 themes
// and 500 icons that the site shows.
import components from '../../data/components.json' with { type: 'json' }
import icons from '../../data/icons.json' with { type: 'json' }
import { PREVIEW_BASE as BASE } from '../../data/preview-css.ts'
import templates from '../../data/templates.json' with { type: 'json' }
import themes from '../../data/themes.json' with { type: 'json' }
import type { IconRecord, LibraryRecord, SiteTheme } from '../../lib/types.ts'
import type { Kind, LibraryItem } from '../types.ts'

export const pascal = (id: string) => id.replace(/(^|-)([a-z0-9])/g, (_, _dash, c: string) => c.toUpperCase())
const TOKEN = /var\(--(canvas|text|muted|card|soft|accent)\)/
const entry = (kind: Kind) => (v: LibraryRecord): [string, LibraryItem] => [v.id, {
  id: v.id, kind, name: v.name, category: v.category, tags: v.tags, component: pascal(v.id),
  html: v.html.trim(), css: v.css.trim(), js: v.javascript.trim(),
  // Many designs have a palette of their own, which a theme leaves alone.
  themed: TOKEN.test(v.css),
}]
export const TEMPLATES: Record<string, LibraryItem> = Object.fromEntries((templates as LibraryRecord[]).map(entry('template')))
export const COMPONENTS: Record<string, LibraryItem> = Object.fromEntries((components as LibraryRecord[]).filter((v) => !v.id.startsWith('lucian-')).map(entry('component')))
export const TEMPLATE_IDS = Object.keys(TEMPLATES)
export const COMPONENT_IDS = Object.keys(COMPONENTS)
export const ICONS: IconRecord[] = icons
export const ICON_IDS = ICONS.map((i) => i.name)
export const iconOf = new Map(ICONS.map((i) => [i.name, i]))
export const SITE_THEMES: SiteTheme[] = themes
export const PREVIEW_BASE = BASE.trim()
