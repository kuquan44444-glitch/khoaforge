'use client'
import NextLink from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { bundle, PARTS, type Part } from '../lib/document'
import { copy } from '../lib/feedback'
import { useHydrated } from '../lib/store'
import { isLocal } from '../lib/routes'
import { useMode, type Mode } from '../lib/themes'
import type { Card, Item } from '../lib/types'
import { useUserData, type DeviceSize } from '../lib/user-data'
import { cameFromList } from '../lib/visited'
import { Button, IconButton } from './button'
import { Cards } from './cards'
import { Entered } from './entered'
import { FrameworkCode, FRAMEWORK_TABS, type ItemFramework } from './framework-code'
import { Icon } from './icon'
import { closeModal, Modal } from './modal'
import { DevicePreview, DeviceTabs, Preview } from './preview'
import { Reactions } from './reactions'
import { Section } from './section'
import { categoryLabel, useLang, useText } from '../lib/lang'

const LABELS = [
  ['purpose', 'Mục đích'],
  ['features', 'Tính năng'],
  ['usage', 'Cách dùng'],
  ['customization', 'Tùy chỉnh'],
  ['responsive', 'Responsive'],
  ['technologies', 'Công nghệ'],
] as const

export function Detail({ item, related }: { item: Item; related: Card[] }) {
  const { lang } = useLang()
  const tx = useText()
  const name = lang === 'en' && item.nameEn ? item.nameEn : item.name
  const description = lang === 'en' && item.descriptionEn ? item.descriptionEn : item.description
  const router = useRouter()
  const hydrated = useHydrated()
  const siteMode = useMode()
  const { size: usual } = useUserData().prefs
  // Nothing means "as the site": its theme and the size from the settings.
  const [ownMode, setMode] = useState<Mode | null>(null)
  const [ownSize, setSize] = useState<DeviceSize | null>(null)
  const [tab, setTab] = useState<Part>('HTML')
  const [framework, setFramework] = useState<ItemFramework | null>(null)
  const [run, setRun] = useState(0)
  const [expanded, setExpanded] = useState(false)
  const mode = ownMode ?? siteMode
  // A 1280 px page is unreadable on a phone, so phones start with the Phone layout.
  const size = ownSize ?? (hydrated && innerWidth < 640 && usual === 'desktop' ? 'mobile' : usual)

  // The CSS part holds styles of this page for a design that was made here, so it needs the browser.
  const parts = hydrated ? bundle(item, mode) : null
  const code = tab === 'HTML' ? item.html : (parts?.[tab] ?? '') || (parts ? '// Mẫu này không cần JavaScript.' : '')
  const entries = LABELS.map(([key]) => [tx(key), [item.overview[key]].flat().join(' · ')])
  const overview = [item.description, ...entries.map((row) => row.join(' — '))].join('\n')
  const list = item.template ? '/templates/' : '/components/'
  return (
    <>
      <NextLink
        className="inline-flex items-center gap-2 text-ink2 hover:text-ink mt-9 text-sm"
        href={list}
        data-do="back"
        onClick={(e) => {
          if (!cameFromList()) return
          e.preventDefault()
          router.back()
        }}
      >
        <Icon name="back" size={17} /> {tx('back')}
      </NextLink>
      <div className="toolbar my-6">
        <div className="min-w-0">
          <h1 className="display text-3xl md:text-4xl">{name}</h1>
          <p className="text-ink2 mt-2">
            {categoryLabel(item.category, lang)}
          </p>
        </div>
        <div className="toolbar">
          <Reactions item={item} />
          <IconButton icon="share" label="Sao chép liên kết" onClick={() => copy(location.href, 'Đã sao chép liên kết')} />
          <Button icon="copy" className="pill pill-main" data-do="copy-full" onClick={() => copy(bundle(item, mode)['Full Code'])}>
            Copy Code
          </Button>
        </div>
      </div>
      <section className="box !p-0 overflow-hidden">
        <div className="toolbar p-3 border-b border-line">
          <h2 className="ml-2 font-medium">Live Preview</h2>
          <div className="flex items-center">
            <IconButton icon="sun" label="Sáng / tối" data-do="mode" onClick={() => setMode(mode === 'dark' ? 'light' : 'dark')} />
            <IconButton
              icon="reset"
              label="Reset Preview"
              data-do="reset"
              onClick={() => {
                setMode(null)
                setSize(null)
                setRun(run + 1)
              }}
            />
            <IconButton icon="external" label="Open Preview" data-do="expand" onClick={() => setExpanded(true)} />
          </div>
          <DeviceTabs size={size} onChange={setSize} />
        </div>
        <DevicePreview item={item} mode={mode} size={size} key={run} />
      </section>
      <div className="grid lg:grid-cols-[2fr_3fr] gap-5 mt-6 items-start">
        <section className="box">
          <div className="toolbar">
            <h2 className="text-xl font-semibold">Overview</h2>
            <Button icon="copy" className="chip" data-do="overview" onClick={() => copy(overview, 'Đã sao chép Overview')}>
              Copy Overview
            </Button>
          </div>
          <p className="mt-5 leading-relaxed">{description}</p>
          <dl className="text-sm">
            {entries.map(([title, text]) => (
              <div key={title}>
                <dt className="mt-4 font-medium">{title}</dt>
                <dd className="text-ink2 mt-1 leading-relaxed">{text}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="box min-w-0">
          <div className="toolbar">
            <h2 className="text-xl font-semibold">Code</h2>
            <Button
              icon="layers"
              className="chip"
              data-do="copy-all"
              onClick={() => {
                const { HTML, CSS, JavaScript } = bundle(item, mode)
                const all = [name, item.category, 'Overview', overview, 'HTML', HTML, 'CSS', CSS, 'JavaScript', JavaScript]
                void copy(all.join('\n\n'), 'Đã sao chép toàn bộ')
              }}
            >
              Copy All
            </Button>
          </div>
          {/* Designs that were made in this browser are not in the library. */}
          {!isLocal(item.id) && (
            <div className="flex flex-wrap gap-1 mt-4" role="group" aria-label="Framework">
              {FRAMEWORK_TABS.map(([id, name]) => (
                <Button className="chip" data-do={'framework-' + (id ?? 'none')} aria-pressed={id === framework} key={name} onClick={() => setFramework(id)}>
                  {name}
                </Button>
              ))}
            </div>
          )}
          {framework && <FrameworkCode id={item.id} framework={framework} key={framework} />}
          <div className="toolbar my-4" hidden={!!framework}>
            <div className="flex flex-wrap gap-1">
              {PARTS.map((part) => (
                <Button className="chip" data-do={'tab-' + part} aria-pressed={part === tab} key={part} onClick={() => setTab(part)}>
                  {part}
                </Button>
              ))}
            </div>
            <Button icon="copy" className="chip" data-do="copy-tab" onClick={() => copy(code)}>
              Copy
            </Button>
          </div>
          <pre tabIndex={0} hidden={!!framework}>
            <code>{code}</code>
          </pre>
        </section>
      </div>
      {related.length > 0 && (
        <Section title={tx('related')} icon="layers">
          <Cards items={related} />
        </Section>
      )}
      {expanded && (
        <Modal label={'Xem trước ' + item.name} className="expanded" onClose={() => setExpanded(false)}>
          <div className="toolbar p-2">
            {item.name}
            <IconButton icon="close" label="Đóng" data-do="close" onClick={closeModal} />
          </div>
          <Preview item={item} mode={mode} />
        </Modal>
      )}
      <Entered />
    </>
  )
}
