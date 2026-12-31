import { LICENSE_FILE, licenseNote } from './license.ts'
import { badgeOf } from '../catalog/badges.ts'
import { FRAMEWORKS } from '../catalog/frameworks.ts'
import { iconSvg } from '../catalog/icons.ts'
import { COMPONENTS, iconOf, pascal, TEMPLATES } from '../catalog/library.ts'
import { FONTS, themeOf, themesOf } from '../catalog/themes.ts'
import { CATALOG, SITE } from '../catalog/versions.ts'
import { applyEdits } from './edits.ts'
import { resolve } from './resolve.ts'
import { json } from './text.ts'
import { validate } from './validate.ts'
import type { Add, Config, ConfigInput, LibraryItem, Plan, PlanBadge, PlanPage, Problem, Project, Resolution, SiteLanguage, Theme } from '../types.ts'
import { VirtualFS } from './vfs.ts'
import { pictureFile } from '../generators/site.ts'

export class ConfigError extends Error {
  readonly errors: Problem[]
  constructor(errors: Problem[]) {
    super('Invalid configuration: ' + errors.map((e) => e.code).join(', '))
    this.errors = errors
  }
}

// Validation and dependency resolution, without loading a template or a generator.
export function check(input: unknown): { config: Config | null; errors: Problem[]; warnings: Problem[]; resolution: Resolution | null } {
  const { config, errors } = validate(input)
  if (!config) return { config, errors, warnings: [], resolution: null }
  const resolution = resolve(config)
  return { config, errors: [...errors, ...resolution.errors], warnings: resolution.warnings, resolution }
}

// Everything the generators read. Project, preview and the separate downloads all start here.
export type Draft = Omit<Plan, 'add'>
// A preview also shows pages that are not finished, for example one without components.
export async function createPlan(input: ConfigInput, { preview = false, language }: { preview?: boolean; language?: SiteLanguage } = {}): Promise<Draft> {
  const { config, errors: all, warnings, resolution } = check(input)
  const errors = preview ? all.filter((e) => e.field !== 'pages' && e.field !== 'siteUrl' && e.code !== 'noThemeName') : all
  if (errors.length || !config || !resolution) throw new ConfigError(errors)
  // A preview shows one language at a time.
  const languages = language && config.siteLanguages.includes(language) ? [language] : config.siteLanguages
  const [main, other] = config.siteLanguages
  const plainFiles = config.framework === 'html' && !preview
  const edited = new Map<string, LibraryItem>()
  const itemOf = (item: LibraryItem) => {
    if (!edited.has(item.id)) edited.set(item.id, applyEdits(item, config.edits[item.id], {
      languages,
      // Every page is one step below the root, so these addresses also work below a folder.
      pageAddress: (i) => config.pages[i] && (config.pages[i].path ? config.pages[i].path + (plainFiles ? '.html' : '') : plainFiles ? 'index.html' : './'),
      picture: preview ? (id) => `var(--picture-${id})` : (id) => `url('./${pictureFile(config, id).path}')`,
      linkTarget: config.framework === 'flutter-web' ? '_top' : undefined,
    }))
    return edited.get(item.id)!
  }
  const icons = config.selectedIcons.map((id) => iconOf.get(id)!)
  const badges = config.selectedBadges.map((id): PlanBadge => {
    const options = config.badgeOptions[id]
    return { id, ...options, look: badgeOf(id).look, icon: icons.find((i) => i.name === options.icon) }
  })
  const pages = config.pages.map(({ path, name: first, templateId, blocks, description = '', translation = first }, i): PlanPage => {
    const template = templateId ? itemOf(TEMPLATES[templateId]) : undefined
    const names: PlanPage['names'] = [[main, first], ...(other ? [[other, translation] as [SiteLanguage, string]] : [])]
    const name = languages[0] === main ? first : translation
    const about = { path, name, description, names: names.filter(([l]) => languages.includes(l)) }
    return template ? { ...about, view: template.component, template, blocks: [] } : { ...about, view: pascal(i ? path : 'home') + 'View', blocks: blocks.map((id) => itemOf(COMPONENTS[id])) }
  })
  const templates = [...new Set(pages.flatMap((page) => page.template ?? []))]
  const themes = themesOf(config)
  const components = config.selectedComponents.map((id) => itemOf(COMPONENTS[id]))
  const items = [...new Set([...templates, ...pages.flatMap((page) => page.blocks), ...components])]
  const { selected, packages } = resolution
  const active = new Set(selected)
  const ts = config.language === 'typescript'
  return {
    config,
    selected,
    packages,
    warnings,
    has: (...ids) => ids.some((id) => active.has(id)),
    ts,
    // Type annotations written inline in a template vanish in JavaScript projects.
    T: (annotation) => (ts ? annotation : ''),
    x: ts ? 'ts' : 'js',
    themes,
    defaultTheme: themeOf(config.defaultThemeId, config.customThemes),
    multi: config.themeIds.length > 1,
    icons,
    badges,
    pages,
    home: pages[0],
    menu: pages.length > 1,
    lang: languages[0],
    lingual: languages.length > 1,
    linked: items.some((item) => item.linked),
    shaped: themes.some((theme) => (theme.radius ?? 1) !== 1 || !!FONTS[theme.font ?? 'sans']),
    templates,
    components,
    items,
    // The library page shows everything that was selected next to the pages.
    showcase: components.length + icons.length + badges.length > 0,
  }
}
// A single SVG file cannot read the project's tokens, so token names become their light colour.
const fileColor = ({ iconColor, defaultThemeId, customThemes }: Config) => (themeOf(defaultThemeId, customThemes).colors as Record<string, string>)[iconColor] || iconColor

async function collect(plan: Draft, write: (add: Add) => void): Promise<Project> {
  const vfs = new VirtualFS()
  await write((path, content, options) => vfs.add(path, content, options))
  vfs.add(LICENSE_FILE, licenseNote)
  const files = vfs.list()
  return {
    files,
    warnings: plan.warnings,
    metadata: {
      root: plan.config.name,
      framework: plan.config.framework,
      catalog: CATALOG.version,
      count: files.length,
      packages: plan.packages,
    },
  }
}

// The same input and catalog always give the same files. Source preview and ZIP share the result.
export async function generateProject(input: ConfigInput) {
  const plan = await createPlan(input)
  const { default: generator } = await FRAMEWORKS[plan.config.framework].load()
  return collect(plan, (add) => generator({ ...plan, add }))
}

// Download B: the selected icons on their own.
export async function generateIcons(input: ConfigInput) {
  const plan = await createPlan({ ...input, deps: [] })
  const { icons, config } = plan
  if (!icons.length) throw new ConfigError([{ field: 'selectedIcons', code: 'required' }])
  const options = { size: config.iconSize, stroke: config.iconStroke, color: fileColor(config) }
  const result = await collect(plan, (add) => {
    for (const icon of icons) add(`svg/${icon.name}.svg`, iconSvg(icon, options) + '\n')
    add('README.md', `# Icons\n\n${icons.length} icons from the [KhoSkill library](${SITE}icons/), MIT License.\n`)
    add('icons.json', json({ source: SITE, license: 'MIT', ...options, icons: icons.map(({ name, category }) => ({ name, category, file: `svg/${name}.svg` })) }))
  })
  return { ...result, metadata: { ...result.metadata, root: `${config.name}-icons` } }
}

// Download C: the badge component of the chosen framework, its styles and an example.
export async function generateBadges(input: ConfigInput) {
  const plan = await createPlan({ ...input, deps: [] })
  if (!plan.badges.length) throw new ConfigError([{ field: 'selectedBadges', code: 'required' }])
  const { badgeKit } = await import('../generators/badge.ts')
  const result = await collect(plan, (add) => badgeKit({ ...plan, add }))
  return { ...result, metadata: { ...result.metadata, root: `${plan.config.name}-badges` } }
}

// A self-contained page for the live preview: a page by its place in the list, or the library page.
export async function renderPreview(input: ConfigInput, { language, ...options }: { themeId?: string; page?: number | 'library'; extra?: string; edit?: boolean; language?: SiteLanguage } = {}) {
  const plan = await createPlan({ ...input, framework: 'html', language: 'javascript', version: undefined, packageManager: undefined, deps: [] }, { preview: true, language: language ?? input.siteLanguages?.[0] })
  const { previewDocument } = await import('../generators/html.ts')
  return previewDocument({ ...plan, add: () => {} }, options)
}
// One library item on its own, for the pickers.
export async function renderItem(item: LibraryItem, theme: string | Theme, options?: { extra?: string }) {
  const { itemDocument } = await import('../generators/html.ts')
  return itemDocument(item, typeof theme === 'string' ? themeOf(theme) : theme, options)
}
