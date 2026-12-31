'use client'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { useAccounts, useGuest } from '../lib/account/account'
import { rememberPage } from '../lib/account/return'
import { isLite, whenIdle } from '../lib/device'
import { positionMark } from '../lib/motion/entry'
import { withoutSlash } from '../lib/routes'
import { initials, useUserData } from '../lib/user-data'
import { Icon } from './icon'
import { Link } from './link'
import { Logo } from './logo'
import { Notifications } from './notifications'
import { Search } from './search'
import { ThemeToggle } from './theme-toggle'
import { useLang, useText } from '../lib/lang'

const MAIN = [['/templates/', 'Templates'], ['/components/', 'Components'], ['/themes/', 'Themes'], ['/icons/', 'Icons'], ['/badges/', 'Badges'], ['/generator/', 'Generator'], ['/docs/', 'Docs']] as const


// The page a visitor is on, as the header names it: a single design belongs to its list.
function section(pathname: string) {
  const [, page = ''] = withoutSlash(pathname).split('/')
  return page === 'component' || page === 'local' ? 'components' : page === 'template' ? 'templates' : page
}
type Popup = 'menu' | 'user' | null
type Panel = 'search' | 'bell' | null

export function Header() {
  const { lang, setLang } = useLang()
  const tx = useText()
  const pathname = usePathname()
  const router = useRouter()
  const page = section(pathname)
  const user = useUserData()
  const accounts = useAccounts()
  const guest = useGuest()
  const [popup, setPopup] = useState<Popup>(null)
  const [panel, setPanel] = useState<Panel>(null)
  const [scrolled, setScrolled] = useState(false)
  const [shownPath, setShownPath] = useState(pathname)
  // A new page closes whatever was open.
  if (shownPath !== pathname) {
    setShownPath(pathname)
    setPopup(null)
    setPanel(null)
  }
  const menuButton = useRef<HTMLButtonElement>(null)
  const userButton = useRef<HTMLButtonElement>(null)
  const userMenu = useRef<HTMLElement>(null)
  const menu = useRef<HTMLElement>(null)

  // The main pages load ahead, but only once this one has had the connection for itself.
  useEffect(() => { if (isLite() || matchMedia('(pointer: coarse)').matches) return; return whenIdle(() => MAIN.forEach(([href]) => router.prefetch(href))) }, [router])
  useEffect(() => {
    const onScroll = () => setScrolled(scrollY > 8)
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPopup(null)
        if (!document.querySelector('dialog[open]')) setPanel('search')
      }
    }
    addEventListener('scroll', onScroll, { passive: true })
    addEventListener('keydown', onKey)
    return () => {
      removeEventListener('scroll', onScroll)
      removeEventListener('keydown', onKey)
    }
  }, [])
  useEffect(() => {
    if (!popup) return
    const dismiss = (e: Event) => {
      if (!(e.target as Element).closest?.('.pop, [data-do=menu], [data-do=user]')) setPopup(null)
    }
    // Clicks inside a preview never reach this document, but focus moving there does.
    const onBlur = () => document.activeElement?.tagName === 'IFRAME' && setPopup(null)
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setPopup(null)
      const opener = { menu: menuButton, user: userButton }[popup]
      opener.current?.focus({ preventScroll: true })
    }
    document.addEventListener('click', dismiss)
    document.addEventListener('focusin', dismiss)
    addEventListener('blur', onBlur)
    addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('click', dismiss)
      document.removeEventListener('focusin', dismiss)
      removeEventListener('blur', onBlur)
      removeEventListener('keydown', onKey)
    }
  }, [popup])

  function toggle(which: NonNullable<Popup>, detail: number) {
    const open = popup !== which
    setPopup(open ? which : null)
    // A click without a pointer comes from the keyboard, which continues inside the menu.
    if (open && !detail) requestAnimationFrame(() => ({ menu, user: userMenu })[which].current?.querySelector('a')?.focus({ preventScroll: true }))
  }
  const mark = (e: { target: EventTarget; currentTarget: Element }) => {
    const link = (e.target as Element).closest<HTMLElement>('a')
    if (link) positionMark(e.currentTarget, link)
  }
  const current = (href: string) => (withoutSlash(href) === '/' + page ? 'page' : undefined)
  const links = (list: readonly (readonly [string, string])[]) =>
    list.map(([href, name]) => (
      <Link href={href} aria-current={current(href)} key={href} onClick={() => (setPopup(null), href === '/login/' && rememberPage())}>
        {name}
      </Link>
    ))
  const unread = user.notes.filter((n) => !n.read).length
  const badge = initials(user.prefs.name)
  // Registering starts on the sign-in page.
  const own: (readonly [string, string])[] = guest ? [['/login/', tx('signIn')]] : [['/profile/', tx('profile')], ['/bookmarks/', tx('saved')]]
  return (
    <header className={'sticky top-0 z-40 border-b border-line' + (scrolled ? ' scrolled' : '')}>
      <div className="bar flex items-center">
        <Logo current={page === ''} />
        <WideNav page={page}>{links(MAIN)}</WideNav>
        <div className="actions flex items-center">
          <button type="button" className="find" data-do="search" aria-label={tx('search') + ' Ctrl K'} aria-keyshortcuts="Control+k Meta+k" onClick={() => setPanel('search')}>
            <Icon name="search" lively />
            <span>{tx('search')}</span>
            <kbd>Ctrl K</kbd>
          </button>
          <button type="button" className="ib" data-do="lang" aria-label={lang === 'vi' ? 'Switch to English' : 'Chuyển sang tiếng Việt'} title={lang === 'vi' ? 'English' : 'Tiếng Việt'} onClick={() => setLang(lang === 'vi' ? 'en' : 'vi')} style={{ fontSize: 12, fontWeight: 700 }}>
            {lang === 'vi' ? 'EN' : 'VI'}
          </button>
          <ThemeToggle />
          {!guest && (
            <Link href="/bookmarks/" className="ib" aria-label="Đã lưu" aria-current={current('/bookmarks')}>
              <Icon name="bookmark" lively />
              <sup id="saved-count">{user.saves.length || ''}</sup>
            </Link>
          )}
          <button type="button" className="ib" data-do="bell" aria-label="Thông báo" onClick={() => setPanel('bell')}>
            <Icon name="bell" lively />
            <sup id="unread">{unread || ''}</sup>
          </button>
          {guest ? (
            <Link href="/login/" className="sign-in" onClick={rememberPage} aria-current={current('/login')}>
              {tx('signIn')}
            </Link>
          ) : accounts ? (
            <button type="button" className="avatar" ref={userButton} data-do="user" aria-expanded={popup === 'user'} aria-label={badge + ' · Tài khoản và cài đặt'} title="Tài khoản và cài đặt" onClick={(e) => toggle('user', e.detail)}>
              {badge}
            </button>
          ) : (
            <Link href="/profile/" className="avatar" aria-label={badge + ' · Hồ sơ và cài đặt'} title="Hồ sơ và cài đặt" aria-current={current('/profile')}>
              {badge}
            </Link>
          )}
          <button type="button" className="ib compact" ref={menuButton} data-do="menu" aria-expanded={popup === 'menu'} aria-label="Menu" onClick={(e) => toggle('menu', e.detail)}>
            <Icon name="menu" size={22} lively />
          </button>
        </div>
        <nav className="pop step" id="menu" aria-label="Menu di động" ref={menu} hidden={popup !== 'menu'} onPointerOver={mark} onFocus={mark}>
          <i className="thumb" />
          {links([...MAIN, ['/', tx('home')], ...own])}
        </nav>
        {accounts && !guest && (
          <nav className="pop step" id="user" aria-label="Tài khoản" ref={userMenu} hidden={popup !== 'user'} onPointerOver={mark} onFocus={mark}>
            <i className="thumb" />
            {links(own)}
          </nav>
        )}
      </div>
      {panel === 'search' && <Search onClose={() => setPanel(null)} />}
      {panel === 'bell' && <Notifications onClose={() => setPanel(null)} />}
    </header>
  )
}

// The main links, with a line that slides to the current page.
function WideNav({ page, children }: { page: string; children: React.ReactNode }) {
  const nav = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = nav.current!
    const move = () => {
      const active = el.querySelector<HTMLElement>('[aria-current=page]')
      el.style.setProperty('--visible', active ? '1' : '0')
      if (!active) return
      el.style.setProperty('--left', active.offsetLeft + 'px')
      el.style.setProperty('--length', active.offsetWidth + 'px')
    }
    move()
    // Measure again once fonts and layout settle, so the line lands under the current page (e.g. Docs).
    const frame = requestAnimationFrame(move)
    document.fonts?.ready.then(move)
    const sizes = new ResizeObserver(move)
    for (const part of [el, ...el.children]) sizes.observe(part)
    return () => {
      cancelAnimationFrame(frame)
      sizes.disconnect()
    }
  }, [page])
  return (
    <nav aria-label="Chính" className="wide flex items-center" ref={nav}>
      {children}
    </nav>
  )
}
