'use client'
import badges from '../data/badges.json'
import icons from '../data/icons.json'
import themes from '../data/themes.json'
import { COMPONENTS, TEMPLATES } from '../lib/catalog'
import { REPOSITORY } from '../lib/site'
import { Members } from './account/members'
import { Link } from './link'
import { Logo } from './logo'
import { useText } from '../lib/lang'

const LIBRARY = [
  ['/templates/', 'Templates', TEMPLATES.length],
  ['/components/', 'Components', COMPONENTS.length],
  ['/themes/', 'Themes', themes.length],
  ['/icons/', 'Icons', icons.length],
  ['/badges/', 'Badges', badges.length],
] as const

export function Footer() {
  const tx = useText()
  const TOOLS = [['/generator/', 'Generator', tx('generatorLine')], ['/docs/', 'Docs', tx('docsLine')]] as const
  const OWN = [['/bookmarks/', tx('saved')], ['/profile/', tx('profile')]] as const
  return (
    <footer className="border-t border-line">
      <div className="wrap foot-main">
        <div className="foot-brand">
          <Logo />
          <p>
            Design. Build. Create.
            <br />
            {tx('libraryLine')}
          </p>
        </div>
        <nav className="foot-library" aria-label="Library">
          {LIBRARY.map(([href, name, amount]) => (
            <Link href={href} key={href}>
              {name} <small>{amount}</small>
            </Link>
          ))}
        </nav>
        <nav className="foot-tools" aria-label="Tools">
          <b>Tools</b>
          {TOOLS.map(([href, name, text]) => (
            <Link href={href} key={href}>
              {name}
              <small>{text}</small>
            </Link>
          ))}
        </nav>
        <nav className="foot-help" aria-label="Help">
          <b>Help</b>
          <Link href="/">{tx('home')}</Link>
          <Members>
            {OWN.map(([href, name]) => (
              <Link href={href} key={href}>
                {name}
              </Link>
            ))}
          </Members>
          <a href={REPOSITORY} target="_blank" rel="noreferrer">
            GitHub
          </a>
        </nav>
      </div>
      <div className="wrap foot-legal">
        <address>
          <p>
            <b>{tx('admin')}</b>{' '}
            <a href="https://t.me/locphat88886" target="_blank" rel="noreferrer">
              Telegram @locphat88886
            </a>
          </p>
          <p>{tx('sampleData')}</p>
        </address>
        <div>
          <span>© {new Date().getFullYear()} KhoSkill</span>
          <Link href="/privacy/">{tx('privacy')}</Link>
          <Link href="/terms/">{tx('terms')}</Link>
          <Link href="/licenses/">{tx('licenses')}</Link>
        </div>
      </div>
    </footer>
  )
}
