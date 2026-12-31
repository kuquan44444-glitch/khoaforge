import { BADGES, SHAPES, SIZES, TONES, badgeOf } from '../catalog/badges.ts'
import { FRAMEWORKS } from '../catalog/frameworks.ts'
import { ICON_COLORS, ICON_SIZES, ICON_STROKES } from '../catalog/icons.ts'
import { COMPONENT_IDS, COMPONENTS, ICON_IDS, TEMPLATE_IDS, TEMPLATES } from '../catalog/library.ts'
import { CUSTOM_COLORS, CUSTOM_IDS, FONTS, RADII, THEME_IDS } from '../catalog/themes.ts'
import type { BadgeOptions, Config, CustomTheme, FontId, FrameworkId, ItemEdits, PackageManager, Page, Problem, SiteLanguage } from '../types.ts'
import { isPage, originalText, slotsOf } from './edits.ts'

export const LIMITS = { name: 64, description: 200, author: 100, version: 40, badge: 30, pages: 12, path: 40, pageName: 40, themeName: 30, about: 200, text: 2000, link: 300, alt: 150, images: 40, imageSize: 1_600_000 }
export const SITE_LANGUAGES: SiteLanguage[] = ['en', 'vi']
export const IMAGE = /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/
// An address that a button may open. Anything else, above all javascript:, stays out.
export const LINK = /^(https?:\/\/[^\s"'<>\\`{}]+|mailto:[^\s"'<>\\`{}]+@[^\s"'<>\\`{}]+|tel:\+?[\d ().-]+)$/i
const SITE_URL = /^https?:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*(:\d+)?(\/[\w.~-]+)*$/i
export const HOME = 'Home'
// Addresses that the frameworks, the project itself or Windows need.
const RESERVED = /^(home|index|library|examples|assets|css|js|components|templates|themes|api|public|static|src|error|icon|favicon|con|prn|aux|nul|com\d|lpt\d)$/
const WINDOWS = /^(con|prn|aux|nul|com\d|lpt\d)$/
const SEMVER =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(-(0|[1-9]\d*|\d*[a-z-][\da-z-]*)(\.(0|[1-9]\d*|\d*[a-z-][\da-z-]*))*)?$/i

export const slugify = (value: unknown) =>
  String(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, LIMITS.name)
    .replace(/^-+|-+$/g, '')

// One line of printable text. Control and bidirectional characters could hide content in a file.
const clean = (value: unknown, max: number) =>
  String(value ?? '')
    .replace(/[\x00-\x1f\x7f-\x9f\u2028\u2029\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]+/g, ' ')
    .toWellFormed()
    .trim()
    .slice(0, max)
    .toWellFormed()


export function defaultConfig(framework: FrameworkId = 'react-vite'): Config {
  const f = FRAMEWORKS[framework]
  return {
    framework,
    version: f.versions[0],
    language: f.languages[0],
    ...(f.packageManagers.length > 0 && { packageManager: f.packageManagers[0] }),
    name: 'my-awesome-app',
    description: 'A project generated with KhoSkill Generator.',
    projectVersion: '1.0.0',
    author: '',
    pages: [{ path: '', name: HOME, templateId: 'saas-landing', blocks: [] }],
    selectedComponents: [],
    themeIds: ['dark'],
    defaultThemeId: 'dark',
    customThemes: [],
    selectedIcons: [],
    iconSize: 24,
    iconStroke: 1.7,
    iconColor: 'currentColor',
    selectedBadges: [],
    badgeOptions: {},
    deps: [],
    siteLanguages: ['en'],
    siteUrl: '',
    images: {},
    favicon: '',
    shareImage: '',
    edits: {},
  }
}

// Unknown items, keys and addresses are left out, because the form has no field that could show them.
function cleanEdits(raw: unknown, pages: number, images: Record<string, string>) {
  const edits: Record<string, ItemEdits> = {}
  const entries = (value: unknown) => (value && typeof value === 'object' && !Array.isArray(value) ? Object.entries(value as Record<string, unknown>) : [])
  for (const [id, given] of entries(raw)) {
    const item = Object.hasOwn(TEMPLATES, id) ? TEMPLATES[id] : Object.hasOwn(COMPONENTS, id) ? COMPONENTS[id] : null
    if (!item || !given || typeof given !== 'object') continue
    const slots = slotsOf(item)
    const isElement = (key: string) => /^\d+$/.test(key) && +key < slots.elements.length
    const own: ItemEdits = {}
    const from = given as Record<string, unknown>
    // The design has changed since, so its texts may have other numbers now.
    if (from.sum !== undefined && from.sum !== slots.sum) continue
    const texts = entries(from.texts).filter(([language]) => SITE_LANGUAGES.includes(language as SiteLanguage)).map(([language, list]) => [language, Object.fromEntries(
      entries(list).filter(([key, text]) => /^[ps]?\d+$/.test(key) && typeof text === 'string' && originalText(slots, key) !== undefined).map(([key, text]) => [key, clean(text, LIMITS.text)]),
    )] as const).filter(([, list]) => Object.keys(list).length)
    if (texts.length) own.texts = Object.fromEntries(texts)
    const links = entries(from.links).filter(([key, link]) => (isElement(key) || (/^s\d+$/.test(key) && originalText(slots, key) !== undefined)) && typeof link === 'string' && link.length <= LIMITS.link && (isPage(link) ? /^page:\d+$/.test(link) && +link.slice(5) < pages : LINK.test(link)))
    if (links.length) own.links = Object.fromEntries(links) as Record<string, string>
    const pictures = entries(from.pictures).filter(([key, picture]) => isElement(key) && Object.hasOwn(images, String((picture as { id?: unknown } | null)?.id)))
    if (pictures.length) own.pictures = Object.fromEntries(pictures.map(([key, picture]) => [key, { id: String((picture as { id: string }).id), alt: clean((picture as { alt?: unknown }).alt, LIMITS.alt) }]))
    if (Object.keys(own).length) edits[id] = { sum: slots.sum, ...own }
  }
  return edits
}

// Moves a configuration to another framework, keeping what still applies.
export function switchFramework(config: Config, framework: FrameworkId): Config {
  const f = FRAMEWORKS[framework]
  const next: Config = { ...config, framework, version: f.versions[0] }
  if (!f.languages.includes(next.language)) next.language = f.languages[0]
  if (!f.packageManagers.length) delete next.packageManager
  else if (!f.packageManagers.includes(next.packageManager as PackageManager)) next.packageManager = f.packageManagers[0]
  return next
}

// Returns a clean configuration plus the errors, each tied to a field. Nothing throws, because
// the form needs to show every problem at once. Only known IDs ever reach a generator.
export function validate(input: unknown): { config: Config | null; errors: Problem[] } {
  const errors: Problem[] = []
  const fail = (field: keyof Config, code: string, params?: Record<string, unknown>) => errors.push({ field, code, params })
  const raw: Record<string, unknown> = input && typeof input === 'object' ? { ...input } : {}
  const f = Object.hasOwn(FRAMEWORKS, String(raw.framework)) ? FRAMEWORKS[raw.framework as FrameworkId] : null
  if (!f) {
    fail('framework', 'framework')
    return { config: null, errors }
  }
  const config = defaultConfig(raw.framework as FrameworkId)
  const pick = <K extends keyof Config>(field: K, allowed: NonNullable<Config[K]>[], fallback = allowed[0]) => {
    config[field] = fallback
    if (raw[field] === undefined) return
    const given = raw[field] as NonNullable<Config[K]>
    if (allowed.includes(given)) config[field] = given
    else fail(field, 'choice', { allowed: allowed.join(', ') })
  }
  // A list of catalog IDs without repeats. Unknown entries are reported and left out.
  const ids = (field: 'selectedComponents' | 'themeIds' | 'selectedIcons' | 'selectedBadges', catalog: string[]) => {
    const all = new Set(catalog)
    const known = (id: string) => all.has(id)
    const given = raw[field]
    const list: string[] = Array.isArray(given) ? given.filter((id) => typeof id === 'string') : []
    const unique = [...new Set(list)]
    if (unique.length !== list.length) fail(field, 'duplicate')
    const unknown = unique.filter((id) => !known(id))
    if (unknown.length) fail(field, 'unknownIds', { ids: unknown.slice(0, 5).map((id) => id.slice(0, 40)).join(', ') })
    config[field] = unique.filter(known)
  }
  pick('version', f.versions)
  pick('language', f.languages)
  if (f.packageManagers.length) pick('packageManager', f.packageManagers)

  config.name = String(raw.name ?? '').trim()
  if (!config.name) fail('name', 'required')
  else if (config.name.length > LIMITS.name) fail('name', 'long', { max: LIMITS.name })
  else if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(config.name)) fail('name', 'slug', { slug: slugify(config.name) })
  else if (WINDOWS.test(config.name)) fail('name', 'reserved')
  config.description = clean(raw.description, LIMITS.description)
  config.author = clean(raw.author, LIMITS.author)
  config.projectVersion = String(raw.projectVersion ?? '1.0.0').trim()
  if (config.projectVersion.length > LIMITS.version || !SEMVER.test(config.projectVersion))
    fail('projectVersion', 'semver')

  // ----- Pages -----
  const givenPages: Record<string, unknown>[] = Array.isArray(raw.pages) ? raw.pages.filter((p) => p && typeof p === 'object').map((p) => ({ ...p })) : []
  if (!givenPages.length && raw.templateId === undefined) fail('pages', 'noPage')
  if (!givenPages.length) givenPages.push({ templateId: raw.templateId ?? config.pages[0].templateId })
  else if (raw.templateId !== undefined) givenPages[0] = { ...givenPages[0], templateId: raw.templateId, blocks: [] }
  if (givenPages.length > LIMITS.pages) fail('pages', 'tooManyPages', { max: LIMITS.pages })
  const paths = new Set<string>()
  const names = new Set<string>()
  config.pages = givenPages.slice(0, LIMITS.pages).map((given, index): Page => {
    const wrong = (code: string, params?: Record<string, unknown>) => fail('pages', code, { index, ...params })
    const path = index ? String(given.path ?? '').trim().slice(0, 100) : ''
    if (index) {
      // Two addresses that only differ in hyphens would get components of the same name.
      const plain = path.replaceAll('-', '')
      if (!path) wrong('noPath')
      else if (path.length > LIMITS.path) wrong('longPath', { max: LIMITS.path })
      else if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(path)) wrong('path', { slug: slugify(path).replace(/^[0-9-]+/, '').slice(0, LIMITS.path).replace(/-+$/, '') })
      else if (RESERVED.test(path)) wrong('reservedPath', { path })
      else if (paths.has(plain)) wrong('samePath', { path })
      paths.add(plain)
    }
    const name = clean(given.name ?? (index ? '' : HOME), LIMITS.pageName)
    if (!name) wrong('noPageName')
    else if (names.has(name.toLowerCase())) wrong('samePageName', { name })
    names.add(name.toLowerCase())
    const templateId = given.templateId === undefined || given.templateId === '' ? '' : given.templateId
    const known = typeof templateId === 'string' && TEMPLATE_IDS.includes(templateId)
    if (templateId !== '' && !known) wrong('choice')
    const list = Array.isArray(given.blocks) ? [...new Set(given.blocks)] : []
    const blocks = list.filter((id): id is string => typeof id === 'string' && COMPONENT_IDS.includes(id))
    if (blocks.length !== list.length) wrong('unknownIds', { ids: list.filter((id) => !blocks.includes(id as string)).slice(0, 5).map((id) => String(id).slice(0, 40)).join(', ') })
    if (templateId === '' && !blocks.length) wrong('emptyPage')
    const description = clean(given.description, LIMITS.about)
    const translation = clean(given.translation, LIMITS.pageName)
    return { path, name, templateId: known ? templateId : '', blocks, ...(description && { description }), ...(translation && { translation }) }
  })

  // ----- Components, themes and icons -----
  ids('selectedComponents', COMPONENT_IDS)
  const givenThemes = Array.isArray(raw.customThemes) ? raw.customThemes.filter((x) => x && typeof x === 'object') : []
  config.customThemes = []
  for (const given of givenThemes as Partial<CustomTheme>[]) {
    const { id, colors, radius = 1, font = 'sans' } = given
    const fits =
      CUSTOM_IDS.includes(id!) && !config.customThemes.some((x) => x.id === id) && RADII.includes(radius) && Object.hasOwn(FONTS, font) &&
      CUSTOM_COLORS.every((c) => typeof colors?.[c] === 'string' && /^#[0-9a-f]{6}$/i.test(colors[c]))
    if (!fits) {
      fail('themeIds', 'customTheme')
      continue
    }
    // The name ends up in many kinds of files, so it only has characters that mean nothing in any.
    const name = clean(String(given.name ?? '').replace(/[^\p{L}\p{M}\p{N} ._-]/gu, ''), LIMITS.themeName)
    if (!name) fail('themeIds', 'noThemeName')
    const own: CustomTheme = { id: id!, name: name || id!, radius, font: font as FontId, colors: Object.fromEntries(CUSTOM_COLORS.map((c) => [c, colors![c].toLowerCase()])) as CustomTheme['colors'] }
    config.customThemes.push(own)
  }
  ids('themeIds', [...THEME_IDS, ...config.customThemes.map((x) => x.id)])
  if (!config.themeIds.length) fail('themeIds', 'noTheme')
  config.defaultThemeId = String(raw.defaultThemeId ?? config.themeIds[0])
  if (config.themeIds.length && !config.themeIds.includes(config.defaultThemeId)) {
    fail('defaultThemeId', 'defaultTheme')
    config.defaultThemeId = config.themeIds[0]
  }
  ids('selectedIcons', ICON_IDS)
  pick('iconSize', ICON_SIZES, 24)
  pick('iconStroke', ICON_STROKES, 1.7)
  config.iconColor = String(raw.iconColor ?? 'currentColor')
  if (!ICON_COLORS.includes(config.iconColor) && !/^#[0-9a-f]{6}$/i.test(config.iconColor)) {
    fail('iconColor', 'color')
    config.iconColor = 'currentColor'
  }

  // ----- Badges -----
  ids('selectedBadges', BADGES.map((b) => b.id))
  config.badgeOptions = {}
  const allOptions = (raw.badgeOptions || {}) as Record<string, Partial<BadgeOptions> | undefined>
  for (const id of config.selectedBadges) {
    const given = (Object.hasOwn(allOptions, id) && allOptions[id]) || {}
    const { defaults } = badgeOf(id)
    const choose = <K extends 'tone' | 'size' | 'shape'>(key: K, list: BadgeOptions[K][]): BadgeOptions[K] => {
      const value = given[key] as BadgeOptions[K] | undefined
      if (value === undefined) return defaults[key]
      if (list.includes(value)) return value
      fail('selectedBadges', 'badgeOption', { id, key })
      return defaults[key]
    }
    const icon = given.icon || ''
    if (icon && !config.selectedIcons.includes(icon)) fail('selectedBadges', 'badgeIcon', { id })
    config.badgeOptions[id] = {
      text: clean(given.text ?? defaults.text, LIMITS.badge) || defaults.text,
      tone: choose('tone', TONES),
      size: choose('size', SIZES),
      shape: choose('shape', SHAPES),
      icon: config.selectedIcons.includes(icon) ? icon : '',
    }
  }

  // ----- Content and publishing -----
  if (raw.siteLanguages !== undefined) {
    const list = Array.isArray(raw.siteLanguages) ? [...new Set(raw.siteLanguages)].filter((x): x is SiteLanguage => SITE_LANGUAGES.includes(x as SiteLanguage)) : []
    if (list.length) config.siteLanguages = list
    else fail('siteLanguages', 'choice')
  }
  config.siteUrl = String(raw.siteUrl ?? '').trim().replace(/\/+$/, '').slice(0, LIMITS.link)
  if (config.siteUrl && !SITE_URL.test(config.siteUrl)) fail('siteUrl', 'url')
  const images = raw.images && typeof raw.images === 'object' ? Object.entries(raw.images) : []
  config.images = Object.fromEntries(images.filter(([id, data]) => /^[\da-f]{8}$/.test(id) && typeof data === 'string' && data.length <= LIMITS.imageSize && IMAGE.test(data)).slice(0, LIMITS.images))
  for (const key of ['favicon', 'shareImage'] as const) config[key] = Object.hasOwn(config.images, String(raw[key])) ? String(raw[key]) : ''
  config.edits = cleanEdits(raw.edits, config.pages.length, config.images)

  // Unknown IDs stay in the list so that the resolver can name them.
  config.deps = Array.isArray(raw.deps)
    ? [...new Set(raw.deps.filter((id) => typeof id === 'string').map((id) => id.slice(0, 60)))].slice(0, 60)
    : []
  return { config, errors }
}
