'use client'
import type { ReactNode } from 'react'
import { Icon, type UiIcon } from './icon'
import { Link } from './link'
import { Words } from './words'
import { useLang, useText } from '../lib/lang'

const INTRO_EN: Record<string, string> = {
  'Giao diện hoàn chỉnh, sẵn sàng để tùy chỉnh.': 'Complete interfaces, ready to customize.',
  'Tìm mẫu phù hợp, thử trực tiếp và sao chép mã.': 'Find a design, try it live and copy the code.',
}
export function Intro({ title, children }: { title: string; children?: ReactNode }) {
  const { lang } = useLang()
  if (lang === 'en' && typeof children === 'string' && INTRO_EN[children]) children = INTRO_EN[children]
  return (
    <div className="intro">
      <h1 className="display">
        <Words>{title}</Words>
      </h1>
      {children && <p className="text-ink2 mt-3">{children}</p>}
    </div>
  )
}
export function Section({ title, icon, href, children }: { title: string; icon: UiIcon; href?: string; children: ReactNode }) {
  const tx = useText()
  return (
    <section className="shelf reveal step">
      <div className="section-top">
        <h2>
          <Icon name={icon} size={25} />
          <Words>{title}</Words>
        </h2>
        {href && (
          <Link href={href}>
            {tx('viewAll')} <Icon name="arrow" size={17} />
          </Link>
        )}
      </div>
      {children}
    </section>
  )
}
export function Faq({ question, open, children }: { question: string; open?: boolean; children: ReactNode }) {
  return (
    <details className="faq border-b border-line" open={open}>
      <summary className="flex items-center justify-between gap-4 py-5 font-medium">
        {question}
        <span className="plus">
          <Icon name="plus" />
        </span>
      </summary>
      <p className="text-ink2 leading-relaxed pb-5">{children}</p>
    </details>
  )
}
