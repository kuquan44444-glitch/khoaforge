'use client'
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { TEMPLATES } from '../../generator/catalog/library'
import { PRESETS } from '../../generator/catalog/presets'
import { themeOf } from '../../generator/catalog/themes'
import { check, generateBadges, generateIcons, generateProject } from '../../generator/core/generate'
import { fromParams, hasPictures, toParams } from '../../generator/core/share'
import * as storage from '../../generator/core/storage'
import { defaultConfig, validate } from '../../generator/core/validate'
import { buildZip } from '../../generator/core/zip'
import { totalSize } from '../../generator/file-tree'
import { LANGUAGES, translator, type Lang } from '../../generator/i18n'
import { toggle } from '../../generator/search'
import type { Config, Page, Project, ProjectFile } from '../../generator/types'
import { saveFile } from '../../lib/backup'
import { ask, copy, toast } from '../../lib/feedback'
import { loadImages, saveImages, updateProject } from '../../lib/projects'
import { Button, IconButton } from '../button'
import { closeModal } from '../modal'
import { Entered } from '../entered'
import { BadgeSection } from './badge-section'
import { GeneratorContext, type Change } from './context'
import { DependencySection } from './dependency-section'
import './generator.css'
import { IconSection } from './icon-section'
import { ComponentSection } from './library-section'
import { previewConfig, type PreviewPage } from './live-preview'
import { LookDialog } from './look-dialog'
import { PagesSection } from './pages-section'
import { Panel } from './panel'
import { ProjectSection } from './project-section'
import { ProjectsDialog } from './projects-dialog'
import { SiteSection } from './site-section'
import { ThemeSection } from './theme-section'
import { useHistory } from './use-history'

const UI_KEY = 'khoaforge:generator-ui'
function readLang(): Lang {
  try {
    return JSON.parse(localStorage.getItem(UI_KEY) ?? 'null')?.lang === 'en' ? 'en' : 'vi'
  } catch {
    return 'vi'
  }
}
function writeLang(lang: Lang) {
  try {
    localStorage.setItem(UI_KEY, JSON.stringify({ lang }))
  } catch {}
}

// A shared configuration follows the #, so names in it never reach the server.
const readLink = () => fromParams(new URLSearchParams(location.hash.slice(1)))
export default function Generator() {
  // Opening another shared link on this page starts over.
  const [visit, setVisit] = useState(0)
  useEffect(() => {
    const listen = () => readLink() && setVisit((n) => n + 1)
    addEventListener('hashchange', listen)
    return () => removeEventListener('hashchange', listen)
  }, [])
  return <Workspace key={visit} />
}
function start(lang: Lang) {
  const shared = readLink()
  const t = translator(lang)
  // A shared link wins over the stored configuration.
  const saved = shared?.config ? null : storage.load()
  return {
    work: { config: shared?.config ?? saved?.config ?? defaultConfig(), project: saved?.project ?? null },
    waiting: saved?.waiting ?? null,
    notice: !shared ? '' : !shared.config ? t('badLink') : shared.ignored.length ? t('ignored', { ids: shared.ignored.join(', ') }) : '',
  }
}

function Section({ n, title, lead, children }: { n: number; title: string; lead?: string; children: ReactNode }) {
  return (
    <section className="box g-section" id={'g-s' + n} tabIndex={-1} aria-labelledby={'g-h' + n}>
      <h2 id={'g-h' + n}>
        <span>{n}</span>
        {title}
      </h2>
      {lead && <p className="g-lead">{lead}</p>}
      {children}
    </section>
  )
}
const SECTION_OF: Record<string, string> = { pages: 'g-s2', selectedComponents: 'g-s3', selectedIcons: 'g-s5', iconColor: 'g-s5', selectedBadges: 'g-s6', themeIds: 'g-s4', defaultThemeId: 'g-s4' }

function Workspace() {
  const [lang, setLang] = useState(readLang)
  const t = useMemo(() => translator(lang), [lang])
  const [{ work, waiting, notice }] = useState(() => start(lang))
  const { config, project, change: commit, amend, undo, redo, canUndo, canRedo } = useHistory(() => work)
  const ready = usePictures(waiting, amend)
  const [managing, setManaging] = useState(false)
  const [lookTheme, showTheme] = useState<string | null>(null)
  const [wantedPage, setPage] = useState<PreviewPage>(0)
  // The page in the form. The library page has none, so the last one stays open there.
  const [edited, setEdited] = useState(0)
  const [looking, setLooking] = useState<{ id: string; block?: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const result = useMemo(() => check(config), [config])
  const { errors } = result
  const { files, failed } = useFiles(config, errors.length > 0)
  useStorage({ config, project }, ready, () => {
    amend({ project: null })
  })
  const badgeOptions = result.config?.badgeOptions ?? {}
  const shownTheme = lookTheme ?? config.defaultThemeId
  const showcase = config.selectedComponents.length + config.selectedIcons.length + config.selectedBadges.length > 0
  const index = Math.min(edited, config.pages.length - 1)
  const page = showcase && wantedPage === 'library' ? 'library' : index
  const theme = useMemo(() => themeOf(shownTheme, config.customThemes), [shownTheme, config.customThemes])

  const change = useCallback<Change>((patch, options) => {
    // An edited configuration no longer matches the link, and a reload must not undo the edit.
    if (location.hash) history.replaceState(null, '', location.pathname)
    commit(patch, options)
  }, [commit])
  const look = useCallback((id: string, block?: boolean) => setLooking({ id, block }), [])
  const goTo = useCallback((next: PreviewPage) => {
    setPage(next)
    if (next !== 'library') setEdited(next)
  }, [])
  // Something else to work on. It belongs to no saved project, unless one is given.
  function replace(next: Config, project: string | null = null) {
    showTheme(null)
    goTo(0)
    if (location.hash) history.replaceState(null, '', location.pathname)
    commit(next, { project, whole: true })
  }
  useShortcuts(undo, redo)
  function use(id: string) {
    const design = (patch: (page: Page) => Partial<Page>) => {
      goTo(index)
      change((c) => ({ pages: c.pages.map((p, i) => (i === index ? { ...p, ...patch(p) } : p)) }))
    }
    if (id in TEMPLATES) design(() => ({ templateId: id }))
    else if (looking?.block) design((p) => ({ blocks: toggle(p.blocks, id, true) }))
    else change((c) => ({ selectedComponents: toggle(c.selectedComponents, id, true) }))
    setLooking(null)
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`.g-form [value="${id}"]`)?.focus({ preventScroll: true }))
  }
  function firstProblem() {
    const { field = '', params } = errors[0]
    // The fields of another page first have to appear.
    if (typeof params?.index === 'number') flushSync(() => goTo(params.index as number))
    const invalid = field === 'pages' ? '#g-pages [aria-invalid=true]' : `.g-form [name="${field}"]`
    const target = document.querySelector<HTMLElement>(invalid) ?? document.getElementById(SECTION_OF[field] ?? 'g-s7')!
    target.scrollIntoView({ block: 'center' })
    target.focus({ preventScroll: true })
  }
  async function reset() {
    if (!(await ask(t('resetAsk'), { detail: t('resetDetail'), yes: t('reset'), no: t('cancel'), danger: true }))) return
    replace(defaultConfig())
    toast(t('wasReset'))
  }

  async function download(make: () => Promise<Project>, single?: string) {
    if (busy) return
    setBusy(true)
    try {
      const { files, metadata } = await make()
      const name = single ? single + '.svg' : metadata.root + '.zip'
      const drawing = single && files.find((f) => f.path.endsWith('.svg'))
      saveFile(drawing ? new Blob([drawing.content], { type: 'image/svg+xml' }) : new Blob([buildZip(metadata.root, files)], { type: 'application/zip' }), name)
      toast(t('done_zip', { file: name }))
    } catch (error) {
      console.error(error)
      toast(t('failed'))
    }
    setBusy(false)
  }
  // The separate downloads do not depend on the project name being valid.
  const kit = (change?: Partial<Config>) => previewConfig({ ...config, ...change }, errors)
  const downloadIcons = (single?: string) =>
    download(() => generateIcons(kit({ selectedBadges: [], badgeOptions: {}, ...(single && { selectedIcons: [single] }) })), single)

  const n = errors.length
  const status = n ? t('problems', { n }) : failed ? t('failed') : files ? t('summary', { n: files.length, size: totalSize(files) }) : t('generating')
  return (
    <GeneratorContext
      value={{ lang, t, config, errors, warnings: result.warnings, resolution: result.resolution, badgeOptions, change, shownTheme, theme, showTheme, look }}
    >
      <div className="g-main" lang={lang}>
        <div className="intro g-intro">
          <div>
            <h1 className="display">KhoSkill Generator</h1>
            <p className="text-ink2 mt-3">{t('intro')}</p>
          </div>
          <div className="g-tools">
            <div className="segment" role="radiogroup" aria-label={t('language')}>
              {LANGUAGES.map(([id, name]) => (
                <label lang={id} key={id}>
                  <input
                    type="radio"
                    name="lang"
                    value={id}
                    checked={id === lang}
                    onChange={() => {
                      setLang(id)
                      writeLang(id)
                    }}
                  />
                  <span>{name}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
        <p className="g-notice" id="g-notice" role="status" hidden={!notice}>
          {notice}
        </p>
        <div className="g-presets" id="g-presets">
          <span>{t('presets')}</span>
          {PRESETS.map(({ id, name, config }) => (
            <button type="button" className="chip" data-g="preset" data-id={id} key={id} onClick={() => replace(validate({ ...defaultConfig(config.framework), ...config }).config!)}>
              {name}
            </button>
          ))}
        </div>
        <div className="g-layout">
          <form className="g-form" noValidate onSubmit={(e) => e.preventDefault()}>
            <Section n={1} title={t('s1')}>
              <div id="g-project">
                <ProjectSection />
              </div>
              <details className="g-more" open={errors.some((e) => e.field === 'siteUrl') || undefined}>
                <summary>{t('siteSettings')}</summary>
                <SiteSection />
              </details>
            </Section>
            <Section n={2} title={t('s2')} lead={t('s2d')}>
              <PagesSection index={index} onIndex={goTo} />
            </Section>
            <Section n={3} title={t('s3')} lead={t('s3d')}>
              <ComponentSection />
            </Section>
            <Section n={4} title={t('s4')} lead={t('s4d')}>
              <ThemeSection />
            </Section>
            <Section n={5} title={t('s5')} lead={t('s5d')}>
              <IconSection onDownload={downloadIcons} />
            </Section>
            <Section n={6} title={t('s6')} lead={t('s6d')}>
              <BadgeSection onDownload={() => download(() => generateBadges(kit()))} />
            </Section>
            <Section n={7} title={t('s7')} lead={t('s7d')}>
              <DependencySection />
            </Section>
          </form>
          <Panel files={files} page={page} showcase={showcase} onPage={goTo} onUndo={undo} onRedo={redo} />
        </div>
        <div className="g-bar" id="g-bar">
          <div>
            <b>{config.name || '…'}</b>
            <span role="status" className={n || failed ? 'g-bad' : undefined}>
              {status}
            </span>
          </div>
          <IconButton icon="undo" size={18} data-g="undo" label={t('undo')} aria-keyshortcuts="Control+Z" aria-disabled={!canUndo} onClick={undo} />
          <IconButton icon="redo" size={18} data-g="redo" label={t('redo')} aria-keyshortcuts="Control+Shift+Z" aria-disabled={!canRedo} onClick={redo} />
          <IconButton icon="folder" size={18} data-g="projects" label={t('projects')} aria-haspopup="dialog" onClick={() => setManaging(true)} />
          <IconButton icon="reset" size={18} data-g="reset" label={t('reset')} onClick={reset} />
          <IconButton
            icon="share"
            size={18}
            data-g="share"
            label={t('share')}
            onClick={() => copy(`${location.origin}${location.pathname}#${toParams(config)}`, t(hasPictures(config) ? 'linkCopiedNoPictures' : 'linkCopied'))}
          />
          <Button
            icon="download"
            className="pill pill-main"
            data-g="zip"
            aria-busy={busy || undefined}
            aria-disabled={busy || undefined}
            onClick={() => (n ? firstProblem() : download(() => generateProject(config)))}
          >
            {busy ? t('generating') : t('generate')}
          </Button>
        </div>
      </div>
      {looking !== null && <LookDialog {...looking} index={index} page={page} onUse={use} onClose={() => setLooking(null)} />}
      {managing && (
        <ProjectsDialog
          open={project}
          onOpen={(next, id) => {
            replace(next ?? defaultConfig(), id)
            closeModal()
          }}
          onProject={(id) => amend({ project: id })}
          onClose={() => setManaging(false)}
        />
      )}
      <Entered />
    </GeneratorContext>
  )
}

// The pictures of the stored configuration arrive later. Until then nothing may be stored.
function usePictures(waiting: unknown, amend: ReturnType<typeof useHistory>['amend']) {
  const [ready, setReady] = useState(!waiting)
  useEffect(() => {
    if (!waiting) return
    let current = true
    loadImages()
      .catch(() => ({}))
      .then((images) => {
        if (!current) return
        const full = storage.revive({ ...(waiting as Config), images })
        if (full) amend((work) => ({ config: { ...work.config, images: full.images, favicon: full.favicon, shareImage: full.shareImage, edits: full.edits } }))
        setReady(true)
      })
    return () => {
      current = false
    }
  }, [waiting, amend])
  return ready
}
// Keeps the configuration in this browser, and in the saved project that it belongs to.
function useStorage({ config, project }: { config: Config; project: string | null }, ready: boolean, onGone: () => void) {
  const stored = useRef<Config['images'] | null>(null)
  const last = useRef<Config | null>(null)
  const keep = useEffectEvent(() => {
    if (!ready) return
    storage.store(config, project)
    if (stored.current !== config.images) {
      // Nothing to write when there never was a picture.
      if (stored.current || Object.keys(config.images).length) saveImages(config.images).catch(console.error)
      stored.current = config.images
    }
    // Opening a project is no change to it.
    const changed = last.current !== null && last.current !== config
    last.current = config
    if (project && changed) updateProject(project, { config, saved: Date.now() }).then((found) => found || onGone(), console.error)
  })
  useEffect(() => {
    const timer = setTimeout(keep, 200)
    return () => clearTimeout(timer)
  }, [config, project, ready])
  // Leaving the page right after a change keeps the change.
  useEffect(() => () => void keep(), [])
}
// Text fields have their own history.
function useShortcuts(undo: () => void, redo: () => void) {
  useEffect(() => {
    const listen = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase()
      if (!(e.ctrlKey || e.metaKey) || e.altKey || (key !== 'z' && key !== 'y') || document.querySelector('dialog[open]')) return
      // In the edit bar, a text is part of the project's history.
      if (e.target instanceof Element && !e.target.matches('.g-edit textarea') && e.target.closest('textarea, [contenteditable], input:not([type=radio], [type=checkbox], [type=range], [type=color])')) return
      e.preventDefault()
      if (key === 'y' || e.shiftKey) redo()
      else undo()
    }
    addEventListener('keydown', listen)
    return () => removeEventListener('keydown', listen)
  }, [undo, redo])
}

// The files of the project, a moment after the last change.
function useFiles(config: Config, invalid: boolean) {
  const [files, setFiles] = useState<ProjectFile[] | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let current = true
    const timer = setTimeout(async () => {
      let project: Project | null = null
      let broken = false
      try {
        if (!invalid) project = await generateProject(config)
      } catch (error) {
        console.error(error)
        broken = true
      }
      if (!current) return
      setFiles(project?.files ?? null)
      setFailed(broken)
    }, 200)
    return () => {
      current = false
      clearTimeout(timer)
    }
  }, [config, invalid])
  return { files, failed }
}
