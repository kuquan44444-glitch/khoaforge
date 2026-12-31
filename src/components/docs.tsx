'use client'
import { useSearchParams } from 'next/navigation'
import { isValidElement, Suspense, useState, type ReactNode } from 'react'
import { CONFIG } from '../lib/account/config'
import { isLite } from '../lib/device'
import { copy } from '../lib/feedback'
import { norm } from '../lib/text'
import { userData } from '../lib/user-data'
import { Button } from './button'
import { Entered } from './entered'
import { Icon, type UiIcon } from './icon'
import { JumpNav } from './jump'
import { Link } from './link'
import { Faq } from './section'

type Topic = [title: string, icon: UiIcon, questions: [question: string, answer: ReactNode][]]
const settings = <Link href="/profile/">Cài đặt</Link>
const ACCOUNT: Topic = ['Tài khoản', 'user', [
  ['Tài khoản để làm gì?', <><Link href="/login/">Đăng nhập</Link> để dùng cùng hồ sơ, giao diện, mục đã lưu và lượt thích trên mọi thiết bị. </>],
  ['Chức năng nào cần đăng nhập?', 'Generator, Hồ sơ & cài đặt, Đã lưu, lưu và thích mẫu. Xem mẫu, sao chép mã, icon, badge và đổi giao diện thì không cần. Đăng nhập xong, bạn quay lại đúng trang đang mở.'],
  ['Quên mật khẩu', <>Mở <Link href="/forgot-password/">Quên mật khẩu</Link> và nhập email. Nếu không thấy thư, hãy xem mục Thư rác.</>],
  ['Dùng máy chung', <>Trong <Link href="/profile/#account">Tài khoản</Link>, chọn Đăng xuất. Hồ sơ, mục đã lưu và lượt thích rời khỏi máy đó, và hiện lại khi bạn đăng nhập. Lịch sử và thông báo bị xóa.</>],
  ['Yêu cầu về dữ liệu cá nhân', <>Bạn tự xem, sửa và xóa dữ liệu trong Hồ sơ & cài đặt, hoặc gửi email. Quyền của bạn và thời hạn trả lời có trong <Link href="/privacy/">Chính sách quyền riêng tư</Link>.</>],
  ['Xóa tài khoản', <>Trong <Link href="/profile/#account">Tài khoản</Link>, chọn Xóa tài khoản. Email và dữ liệu đồng bộ bị xóa khỏi máy chủ và máy đang dùng. Dự án Generator và mẫu bạn tự nhập vẫn còn trên máy.</>],
]]
const TOPICS: Topic[] = [
  ['Bắt đầu', 'compass', [
    ['Tìm component', <>Vào <Link href="/components/">Components</Link>, lọc theo danh mục, tag hoặc gõ tên. Popular xếp theo lượt thích, với số ban đầu là số liệu minh họa. Newest xếp theo ngày tạo.</>],
    ['Sao chép mã', 'Mở một mẫu, thử trong Live Preview rồi chọn Copy Code để lấy tệp HTML chạy độc lập. Nút Copy chỉ lấy tab đang mở, Copy All lấy cả phần hướng dẫn.'],
    ['Xem theo từng thiết bị', 'Phía trên Live Preview có ba nút Desktop, Tablet và Phone. Mẫu được dàn trang ở kích thước thật rồi thu nhỏ cho vừa màn hình.'],
    ['Lưu mẫu yêu thích', <>Nhấn dấu trang trên thẻ để lưu. Mọi mẫu đã lưu nằm trong <Link href="/bookmarks/">Đã lưu</Link>.</>],
    ['Sao chép icon', <>Trong <Link href="/icons/">Icons</Link>, nhấn icon để xem hoạt ảnh và nhấn nút sao chép ở góc thẻ. Ô định dạng phía trên cho chọn SVG, HTML hoặc SVG động.</>],
  ]],
  ['Giao diện và cài đặt', 'palette', [
    ['Đổi sáng và tối', 'Kéo dây đèn xuống rồi thả. Chỉ chạm vào đèn thì không đổi. Nếu dùng bàn phím, chuyển tới dây đèn bằng Tab rồi nhấn Enter.'],
    ['Chọn bảng màu', <>Có 30 giao diện trong <Link href="/themes/">Themes</Link> và {settings}. Chọn Theo hệ thống để đổi theo điện thoại.</>],
    ['Chuyển sang máy khác', <>Vào {settings}, mục Dữ liệu, chọn Tải bản sao lưu. Trên máy mới, chọn Khôi phục và mở tệp đó.</>],
  ]],
  ...(CONFIG ? [ACCOUNT] : []),
  ['Cài lên điện thoại', 'download', [
    ['Cài trên Android', 'Mở trang bằng Chrome, chọn menu ⋮, chọn Thêm vào màn hình chính rồi Cài đặt.'],
    ['Cài trên iPhone và iPad', 'Mở trang bằng Safari, nhấn Chia sẻ rồi chọn Thêm vào MH chính.'],
    ['Dùng khi mất mạng', 'Sau lần truy cập đầu tiên, ứng dụng mở được cả khi không có mạng.'],
  ]],
  ['Khắc phục sự cố', 'settings', [
    ['Trang bị chậm trong Facebook hoặc Zalo', 'Trình duyệt bên trong ứng dụng yếu hơn Chrome và Safari. KhoSkill tự bật chế độ nhẹ ở đó. Để mượt nhất, mở menu ⋮ hoặc ⋯ của ứng dụng và chọn Mở bằng trình duyệt.'],
    ['Không sao chép được', 'Một số ứng dụng chặn clipboard. Hãy mở trang bằng Chrome hoặc Safari, hoặc chọn đoạn mã trong tab rồi sao chép bằng tay.'],
    ['Mẫu đứng yên trong danh sách', <>Preview nghỉ sau vài giây để tiết kiệm pin. Rê chuột hoặc chạm vào mẫu để chạy tiếp. Nếu vẫn đứng yên, kiểm tra mục Giảm chuyển động trong {settings}.</>],
    ['Mất dữ liệu đã lưu', 'Dữ liệu nằm trong trình duyệt và địa chỉ trang bạn đang dùng. Mở bằng trình duyệt khác hoặc xóa dữ liệu trang sẽ không còn mục đã lưu. Hãy tải bản sao lưu định kỳ.'],
  ]],
  ['Generator', 'layers', [
    ['Tạo một dự án', <>Mở <Link href="/generator/">Generator</Link>, đặt tên, chọn framework và một template, rồi nhấn Generate ZIP. Giải nén và làm theo README trong dự án.</>],
    ['Thêm component, theme, icon và badge', 'Mỗi phần có ô tìm kiếm, nút Chọn hết và Xóa hết. Chọn từ hai theme trở lên thì dự án có sẵn bộ chuyển theme.'],
    ['Chia sẻ cấu hình', 'Nút Chia sẻ tạo liên kết chứa các lựa chọn. Cấu hình cũng được nhớ trong trình duyệt này, nhưng không nằm trong bản sao lưu.'],
  ]],
  ['Dành cho lập trình viên', 'file', [
    ['Chạy dự án', <>Website dùng Next.js, TypeScript và Tailwind CSS. Chạy <code>npm install</code> rồi <code>npm run dev</code> và mở http://localhost:3000.</>],
    ['Preview có an toàn không?', 'Các mẫu trong danh sách là component của chính website. Trang chi tiết và mẫu bạn nhập từ bản sao lưu chạy trong iframe sandbox, không đọc được dữ liệu của trang và không gửi được biểu mẫu ra ngoài.'],
    ['Giấy phép', 'Mã nguồn dùng giấy phép MIT, bạn được dùng trong dự án cá nhân và thương mại. Khi phân phối lại mã, hãy giữ thông báo bản quyền. Dự án tải từ Generator có sẵn tệp KHOAFORGE-LICENSE.txt.'],
  ]],
]
const STEPS: [UiIcon, title: string, text: string, href: string][] = [
  ['search', 'Tìm mẫu', 'Lọc theo danh mục và tag', '/components/'],
  ['desktop', 'Thử trực tiếp', 'Xem trên ba thiết bị', '/templates/'],
  ['copy', 'Sao chép', 'Dán vào dự án của bạn', '/icons/'],
  ['code', 'Tùy chỉnh', 'Ghép trang, sửa nội dung rồi tải về', '/generator/'],
]
const KEYS = [
  ['Ctrl K', 'Mở tìm kiếm'],
  ['↑ ↓', 'Chọn kết quả'],
  ['Enter', 'Mở mục đang chọn'],
  ['Esc', 'Đóng hộp thoại'],
  ['Tab', 'Chuyển tới mục kế tiếp'],
]
function textOf(node: ReactNode): string {
  if (Array.isArray(node)) return node.map(textOf).join('')
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children)
  return typeof node === 'string' ? node : ''
}
const deviceInfo = () =>
  [
    navigator.userAgent,
    `${innerWidth}×${innerHeight} @${devicePixelRatio}`,
    'Giao diện: ' + userData().prefs.theme,
    'Chế độ nhẹ: ' + (isLite() ? 'bật' : 'tắt'),
  ].join('\n')

export function Docs() {
  return (
    <Suspense fallback={<Guide wanted="" />}>
      <LinkedGuide />
    </Suspense>
  )
}
function LinkedGuide() {
  const wanted = useSearchParams().get('q') ?? ''
  return (
    <>
      <Guide wanted={wanted} key={wanted} />
      <Entered />
    </>
  )
}
function Guide({ wanted }: { wanted: string }) {
  const [query, setQuery] = useState(wanted)
  const q = norm(query.trim())
  const topics = TOPICS.map(([title, icon, questions], i) => ({
    id: 'topic-' + i,
    title,
    icon,
    questions: questions.filter(([question, answer]) => norm(question + textOf(answer)).includes(q)),
  }))
  const found = topics.filter((topic) => topic.questions.length)
  return (
    <>
      <label className="help-find">
        <Icon name="search" size={20} />
        <input type="search" aria-label="Tìm trong Docs" placeholder="Bạn cần giúp gì?" value={query} onChange={(e) => setQuery(e.target.value)} />
      </label>
      <div id="basics" hidden={!!q}>
        <ol className="steps">
          {STEPS.map(([icon, title, text, href], i) => (
            <li key={title}>
              <Link className="box lively" href={href}>
                <small>Bước {i + 1}</small>
                <Icon name={icon} size={26} lively />
                <b>{title}</b>
                <span>{text}</span>
              </Link>
            </li>
          ))}
        </ol>
      </div>
      <div className="help-grid">
        <JumpNav label="Chủ đề" targets={topics.map(({ id, icon, title }) => [id, icon, title] as const)} onJump={() => setQuery('')} />
        <div className="min-w-0 grid gap-5">
          {found.map(({ id, title, icon, questions }) => (
            <section className="box topic" id={id} key={id}>
              <h2 className="flex items-center gap-2 text-lg font-semibold">
                <Icon name={icon} size={20} />
                {title}
              </h2>
              {questions.map(([question, answer]) => (
                <Faq question={question} open={!!q} key={question}>
                  {answer}
                </Faq>
              ))}
            </section>
          ))}
          {!found.length && (
            <p className="box text-center" id="nothing">
              Không có mục nào phù hợp. Hãy thử từ khác ngắn hơn.
            </p>
          )}
          <section className="box">
            <h2 className="text-lg font-semibold mb-4">Phím tắt</h2>
            <dl className="keys">
              {KEYS.map(([keys, text]) => (
                <div key={keys}>
                  <dt>
                    {keys.split(' ').map((key) => (
                      <kbd key={key}>{key}</kbd>
                    ))}
                  </dt>
                  <dd>{text}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section className="box flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold">Vẫn chưa xong?</h2>
              <p className="text-sm text-ink2">Sao chép thông tin thiết bị rồi gửi kèm mô tả lỗi trên GitHub.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button icon="copy" className="chip" onClick={() => copy(deviceInfo(), 'Đã sao chép thông tin thiết bị')}>
                Sao chép thông tin
              </Button>
              <a className="chip pill-main" href="https://github.com/dangkhoa2004/KhoaForge/issues" target="_blank" rel="noreferrer">
                Báo lỗi trên GitHub
              </a>
            </div>
          </section>
        </div>
      </div>
    </>
  )
}
