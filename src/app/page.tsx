import { CategoryShelf } from '../components/category-shelf'
import { BadgeImage } from '../components/badge-image'
import { Cards } from '../components/cards'
import { Entered } from '../components/entered'
import { Glyph, Icon } from '../components/icon'
import { Link } from '../components/link'
import { Faq, Section } from '../components/section'
import { ThemeCards } from '../components/theme-cards'
import { Words } from '../components/words'
import featured from '../data/featured-badges.json'
import icons from '../data/icons.json'
import themes from '../data/themes.json'
import { badgeURL } from '../lib/badge'
import { COMPONENTS, GROUPS, TEMPLATES, toCard } from '../lib/catalog'
import { motionOf } from '../lib/motion/icons'
import { describe } from '../lib/site'
import { newest, popular } from '../lib/sort'
import type { BadgeRow, Item } from '../lib/types'

const TITLE = 'KhoSkill — Design. Build. Create.'
export const metadata = { ...describe('/', TITLE), title: { absolute: TITLE } }

const SIGNALS = [
  ['Buttons', '/components/buttons/', 'M6 31H22C35 31 36 10 48 10S63 31 78 31'],
  ['Cards', '/components/cards/', 'M6 34H19Q29 34 29 24V18Q29 8 39 8H78'],
  ['Tabs', '/components/tabs/', 'M6 21H78'],
  ['Charts', '/components/charts/', 'M6 35L28 18L43 26L77 5'],
  ['Forms', '/components/sign-in/', 'M6 21H22Q29 21 35 30L39 35L62 9Q65 6 77 6'],
  ['Dock', '/components/dock/', 'M6 9C18 9 21 33 42 33S65 9 78 9'],
]

// Each component appears once on this page, and a shelf avoids repeating a category.
function pickShelves(...lists: Item[][]) {
  const shown = new Set<string>()
  return lists.map((list) => {
    const chosen: Item[] = []
    for (const strict of [true, false])
      for (const item of list) {
        if (chosen.length === 4) break
        if (shown.has(item.id) || (strict && chosen.some((c) => c.category === item.category))) continue
        shown.add(item.id)
        chosen.push(item)
      }
    return chosen.map(toCard)
  })
}
const [top, latest, highlights] = pickShelves(COMPONENTS.toSorted(popular), COMPONENTS.toSorted(newest), [...COMPONENTS.filter((v) => v.featured), ...COMPONENTS])
const groups = GROUPS.map(([group, names]) => [group, names.map((name) => ({ name, amount: COMPONENTS.filter((v) => v.category === name).length }))] as [string, { name: string; amount: number }[]])

export default function Home() {
  return (
    <>
      <div className="hero relative isolate text-center">
        <div className="hero-grid absolute inset-0 -z-10" />
        <div>
          <h1 className="display">
            <Words>Thư viện UI cho</Words>
            <br />
            <Words>Design Engineers.</Words>
          </h1>
          <nav className="signals" aria-label="Danh mục nổi bật">
            {SIGNALS.map(([name, href, path], i) => (
              <Link href={href} style={{ '--order': i } as React.CSSProperties} key={name}>
                <svg viewBox="0 0 84 42" aria-hidden="true">
                  <path d={path} />
                  <path d={path} pathLength="1" />
                </svg>
                {name}
              </Link>
            ))}
          </nav>
          <p>
            Khám phá, tùy chỉnh và sao chép các UI Components, Templates
            <br className="hidden sm:block" /> và hiệu ứng giao diện dành cho lập trình viên.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link className="pill pill-main" href="/templates/">
              Khám phá Templates <Icon name="arrow" />
            </Link>
          </div>
        </div>
      </div>
      <Section title="Popular" icon="flame" href="/components/">
        <Cards items={top} />
      </Section>
      <Section title="New & Noteworthy" icon="spark" href="/components/?sort=newest">
        <Cards items={latest} />
      </Section>
      <Section title="Browse Categories" icon="grid" href="/components/">
        <CategoryShelf groups={groups} />
      </Section>
      <Section title="Featured Components" icon="star" href="/components/?featured=1">
        <Cards items={highlights} />
      </Section>
      <Section title="Templates" icon="layers" href="/templates/">
        <Cards items={TEMPLATES.slice(0, 4).map(toCard)} />
      </Section>
      <Section title="Themes" icon="sun" href="/themes/">
        <ThemeCards themes={themes.slice(0, 3)} />
      </Section>
      <Section title="Icons" icon="grid" href="/icons/">
        <div className="grid grid-cols-6 sm:grid-cols-12 gap-3">
          {icons.slice(0, 12).map(({ name, path }) => (
            <Link href={'/icons/?q=' + name} className="box !p-3 flex justify-center hover:text-tone" aria-label={name} key={name}>
              <Glyph path={path} size={26} motion={motionOf(name)} />
            </Link>
          ))}
        </div>
      </Section>
      <Section title="Badges" icon="tag" href="/badges/">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {(featured as BadgeRow[]).map(([name, ...parts]) => (
            <Link className="box !p-3 flex items-center justify-center h-20 hover:border-tone transition-colors" href={'/badges/?q=' + encodeURIComponent(name)} key={name}>
              <BadgeImage alt={name} src={badgeURL(...parts)} />
            </Link>
          ))}
        </div>
      </Section>
      <Section title="FAQ" icon="chat" href="/docs/">
        <Faq question="Làm sao dùng một component?">Mở mẫu và chọn Copy Code. Lưu nội dung vào tệp .html để chạy độc lập.</Faq>
        <Faq question="Tôi có cần tài khoản không?">Không. Mọi công cụ dùng được ngay trên trình duyệt. Khi bạn không đăng nhập, dữ liệu chỉ lưu trên thiết bị này.</Faq>
        <Faq question="Làm sao chuyển dữ liệu sang thiết bị mới?">Trong Cài đặt, mục Dữ liệu, chọn Tải bản sao lưu. Trên thiết bị mới, chọn Khôi phục và mở tệp đó.</Faq>
      </Section>
      <Entered />
    </>
  )
}
