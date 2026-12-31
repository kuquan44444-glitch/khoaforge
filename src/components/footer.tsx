import badges from '../data/badges.json'
import icons from '../data/icons.json'
import themes from '../data/themes.json'
import { COMPONENTS, TEMPLATES } from '../lib/catalog'
import { REPOSITORY } from '../lib/site'
import { Members } from './account/members'
import { Link } from './link'
import { Logo } from './logo'

const LIBRARY = [
  ['/templates/', 'Templates', TEMPLATES.length],
  ['/components/', 'Components', COMPONENTS.length],
  ['/themes/', 'Themes', themes.length],
  ['/icons/', 'Icons', icons.length],
  ['/badges/', 'Badges', badges.length],
] as const
const TOOLS = [
  ['/generator/', 'Generator', 'Ghép trang và tải về cả dự án.'],
  ['/docs/', 'Docs', 'Hướng dẫn, phím tắt và khắc phục sự cố.'],
] as const
const OWN = [
  ['/bookmarks/', 'Đã lưu'],
  ['/profile/', 'Hồ sơ & cài đặt'],
] as const

export function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="wrap foot-main">
        <div className="foot-brand">
          <Logo />
          <p>
            Design. Build. Create.
            <br />
            Thư viện UI KhoSkill, dựa trên KhoaForge của Đăng Khoa.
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
          <Link href="/">Trang chủ</Link>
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
            <b>Đơn vị chủ quản và người chịu trách nhiệm:</b> Cao Đăng Khoa (Chủ sở hữu website).
          </p>
          <p>
            <b>Địa chỉ:</b> Hải An, Hải Phòng. <b>Email:</b> <a href="mailto:dev.dangkh0a229@gmail.com">dev.dangkh0a229@gmail.com</a>
            <br />
            Lượt thích ban đầu và nội dung trong mẫu là số liệu minh họa.
          </p>
        </address>
        <div>
          <span>© {new Date().getFullYear()} KhoSkill</span>
          <Link href="/privacy/">Quyền riêng tư</Link>
          <Link href="/terms/">Điều khoản sử dụng</Link>
          <Link href="/licenses/">Giấy phép và ghi công</Link>
        </div>
      </div>
    </footer>
  )
}
