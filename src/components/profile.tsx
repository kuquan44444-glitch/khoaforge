'use client'
import { useRouter } from 'next/navigation'
import { useRef } from 'react'
import { useAccount, useAccounts } from '../lib/account/account'
import { downloadBackup, restoreBackup } from '../lib/backup'
import { IN_APP, isLite } from '../lib/device'
import { ask, toast } from '../lib/feedback'
import { install } from '../lib/install'
import { useHydrated } from '../lib/store'
import { THEMES } from '../lib/theme-colors'
import { setTheme } from '../lib/themes'
import { DEFAULTS, initials, save, storageSize, userData, useUserData, type Prefs } from '../lib/user-data'
import { AccountPanel } from './account/overview'
import { AnalyticsSwitch } from './analytics'
import { Button } from './button'
import { JumpNav, type JumpTarget } from './jump'
import { Link } from './link'
import { Panel, Row } from './panel'

const PARTS: JumpTarget[] = [
  ['me', 'edit', 'Hồ sơ'],
  ['account', 'user', 'Tài khoản'],
  ['look', 'palette', 'Giao diện'],
  ['speed', 'bolt', 'Hiệu năng'],
  ['data', 'folder', 'Dữ liệu'],
  ['app', 'desktop', 'Ứng dụng'],
]
// What the browser is estimated to keep for one site, in characters.
const QUOTA = 2500000
const kilobytes = (length: number) => Math.max(0.1, length / 1024).toFixed(1).replace('.', ',') + ' KB'

function change(part: Partial<Prefs>) {
  if (save('prefs', { ...userData().prefs, ...part })) toast('Đã lưu')
}
interface SegmentProps<T extends string> {
  name: string
  label: string
  options: readonly (readonly [T, string])[]
  value: T
  onChange: (value: T) => void
}
function Segment<T extends string>({ name, label, options, value, onChange }: SegmentProps<T>) {
  return (
    <div className="segment" role="radiogroup" aria-label={label}>
      {options.map(([option, text]) => (
        <label key={option}>
          <input type="radio" name={name} value={option} checked={option === value} onChange={() => onChange(option)} />
          <span>{text}</span>
        </label>
      ))}
    </div>
  )
}
// Stores its text when the field loses focus, or on Enter.
function TextField({ name, label, ...props }: { name: 'name' | 'role'; label: string; placeholder?: string }) {
  const stored = useUserData().prefs[name]
  return (
    <label className="field">
      {label}
      <input
        name={name}
        maxLength={60}
        defaultValue={stored}
        key={stored}
        onBlur={(e) => commit(name, e.currentTarget, stored)}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        {...props}
      />
    </label>
  )
}
function commit(name: 'name' | 'role' | 'bio', field: HTMLInputElement | HTMLTextAreaElement, stored: string) {
  const value = field.value.trim()
  if (value === stored) return
  if (name === 'name' && !value) {
    field.value = stored
    return toast('Hãy nhập tên hiển thị.')
  }
  change({ [name]: value })
}

export function Profile({ librarySize }: { librarySize: string }) {
  const router = useRouter()
  const hydrated = useHydrated()
  const { prefs, saves, likes, notes, recent } = useUserData()
  const accounts = useAccounts()
  const account = useAccount()
  const file = useRef<HTMLInputElement>(null)
  const inApp = hydrated && IN_APP
  const used = hydrated ? storageSize() : 0
  const share = Math.min(100, (used / QUOTA) * 100)
  const theme = THEMES.find((t) => t.id === prefs.theme)
  async function forget() {
    if (!(await ask('Xóa lịch sử xem và mọi thông báo?', { detail: 'Bạn không thể hoàn tác.', yes: 'Xóa', danger: true }))) return
    save('notes', [])
    save('recent', [])
  }
  async function restoreDefaults() {
    const sure = await ask('Đưa mọi cài đặt về mặc định?', { detail: 'Hồ sơ, mẫu đã lưu và lượt thích vẫn được giữ.', yes: 'Đặt lại', danger: true })
    if (sure && save('prefs', { ...DEFAULTS, name: prefs.name, role: prefs.role, bio: prefs.bio })) toast('Đã đặt lại cài đặt')
  }
  return (
    <div className="settings">
      <aside className="grid gap-4 content-start">
        <div className="box text-center">
          <div className="face">{initials(prefs.name)}</div>
          <h2 className="text-xl font-semibold mt-4" id="who">
            {prefs.name}
          </h2>
          <p className="text-sm text-tone" id="what">
            {prefs.role || 'Chưa có vai trò'}
          </p>
          <p className="text-sm text-ink2 mt-2" id="about">
            {prefs.bio || 'Thêm vài dòng giới thiệu ở mục Hồ sơ.'}
          </p>
          <div className="grid grid-cols-2 gap-2 mt-5">
            <Link className="stat" href="/bookmarks/">
              <b>{saves.length}</b>Đã lưu
            </Link>
            <Link className="stat" href="/components/">
              <b>{likes.length}</b>Đã thích
            </Link>
          </div>
        </div>
        <JumpNav label="Mục cài đặt" targets={PARTS.filter(([id]) => id !== 'account' || accounts)} />
      </aside>
      <div className="grid gap-5 min-w-0">
        <Panel id="me" icon="edit" title="Hồ sơ" text="Tên hiển thị dùng cho ảnh đại diện.">
          <div className="grid sm:grid-cols-2 gap-4">
            <TextField name="name" label="Tên hiển thị" />
            <TextField name="role" label="Vai trò" placeholder="Design Engineer" />
            <label className="field sm:col-span-2">
              Giới thiệu
              <textarea
                name="bio"
                maxLength={200}
                rows={3}
                placeholder="Bạn đang làm gì?"
                defaultValue={prefs.bio}
                key={prefs.bio}
                onBlur={(e) => commit('bio', e.currentTarget, prefs.bio)}
              />
            </label>
          </div>
        </Panel>
        {accounts && <AccountPanel />}
        <Panel
          id="look"
          icon="palette"
          title="Giao diện"
          text={`Đang dùng ${theme?.name ?? 'theo hệ thống'}. Bấm biểu tượng mặt trời/mặt trăng trên thanh đầu trang để đổi nhanh sáng và tối.`}
        >
          <div className="swatches" role="radiogroup" aria-label="Giao diện">
            <Swatch id="auto" name="Theo hệ thống" background="linear-gradient(120deg,#0a0a0a 50%,#fafafa 50%)" />
            {THEMES.map(({ id, name, colors }) => (
              <Swatch id={id} name={name} background={colors.bg} dots={[colors.tone, colors.ink, colors.stage]} key={id} />
            ))}
          </div>
          <Row title="Khung preview mặc định" text="Kích thước mở đầu trong trang chi tiết.">
            <Segment
              name="size"
              label="Khung preview mặc định"
              options={[['desktop', 'Desktop'], ['tablet', 'Tablet'], ['mobile', 'Phone']]}
              value={prefs.size}
              onChange={(size) => change({ size })}
            />
          </Row>
        </Panel>
        <Panel
          id="speed"
          icon="bolt"
          title="Hiệu năng"
          text={inApp ? 'Bạn đang mở trong trình duyệt của một ứng dụng. Mở bằng Chrome hoặc Safari sẽ mượt hơn.' : 'Chỉnh khi máy nóng, chậm hoặc sắp hết pin.'}
        >
          <Row title="Chế độ nhẹ" text={`Giữ ít preview hơn và cho hoạt ảnh nghỉ sớm. Hiện đang ${hydrated && isLite() ? 'bật' : 'tắt'}.`}>
            <Segment
              name="lite"
              label="Chế độ nhẹ"
              options={[['auto', 'Tự động'], ['on', 'Bật'], ['off', 'Tắt']]}
              value={prefs.lite}
              onChange={(lite) => change({ lite })}
            />
          </Row>
          <Row title="Giảm chuyển động" text="Dừng hoạt ảnh trên website và trong preview.">
            <input
              type="checkbox"
              role="switch"
              className="switch"
              name="reduce"
              aria-label="Giảm chuyển động"
              checked={prefs.reduce}
              onChange={(e) => change({ reduce: e.target.checked })}
            />
          </Row>
        </Panel>
        <Panel id="data" icon="folder" title="Dữ liệu" text={account ? 'Hồ sơ, mục đã lưu và lượt thích cũng nằm trong tài khoản. Mẫu bạn tự nhập thì chỉ có trên trình duyệt này.' : 'Dữ liệu chỉ nằm trên trình duyệt này. Xóa dữ liệu trình duyệt sẽ mất hết, vì vậy hãy sao lưu định kỳ.'}>
          <div className="flex justify-between text-sm">
            <span>Đã dùng {kilobytes(used)}</span>
            <span className="text-ink2">{share < 1 ? 'dưới 1' : Math.round(share)}% hạn mức ước tính</span>
          </div>
          <div className="meter">
            <i style={{ width: Math.max(1, share) + '%' }} />
          </div>
          <Row title="Sao lưu" text="Tải cài đặt, mục đã lưu, đã thích và mẫu của bạn thành một tệp JSON.">
            <Button icon="download" className="chip" data-do="backup" onClick={downloadBackup}>
              Tải bản sao lưu
            </Button>
          </Row>
          <Row title="Khôi phục" text="Gộp dữ liệu từ tệp sao lưu vào trình duyệt này.">
            <Button icon="upload" className="chip" data-do="recover" onClick={() => file.current!.click()}>
              Chọn tệp
            </Button>
            <input
              hidden
              type="file"
              id="backup-file"
              accept=".json,application/json"
              ref={file}
              onChange={(e) => {
                const [chosen] = e.target.files ?? []
                e.target.value = ''
                if (chosen) void restoreBackup(chosen)
              }}
            />
          </Row>
          <Row title="Lịch sử và thông báo" text={`${notes.length} thông báo, ${recent.length} mục xem gần đây.`}>
            <Button icon="trash" className="chip pill-risk" data-do="forget" onClick={forget}>
              Xóa lịch sử
            </Button>
          </Row>
          <AnalyticsSwitch />
          <Row title="Đặt lại cài đặt" text="Trở về mặc định, giữ nguyên mẫu và mục đã lưu.">
            <Button icon="reset" className="chip pill-risk" data-do="restore" onClick={restoreDefaults}>
              Đặt lại
            </Button>
          </Row>
        </Panel>
        <Panel id="app" icon="desktop" title="Ứng dụng" text="Cài KhoSkill vào màn hình chính để mở toàn màn hình và dùng khi mất mạng.">
          <Row title="Cài đặt" text={installHint(hydrated)}>
            <Button icon="download" className="chip" data-do="install" onClick={async () => (await install()) || router.push('/docs/?q=' + encodeURIComponent('cài'))}>
              Cài KhoSkill
            </Button>
          </Row>
          <Row title="Thư viện hiện có" text={librarySize}>
            <Link className="chip" href="/docs/">
              Mở Docs
            </Link>
          </Row>
        </Panel>
      </div>
    </div>
  )
}
function installHint(hydrated: boolean) {
  if (hydrated && matchMedia('(display-mode: standalone)').matches) return 'Bạn đang dùng bản đã cài.'
  if (hydrated && IN_APP) return 'Trình duyệt trong ứng dụng không cài được. Hãy mở bằng Chrome hoặc Safari.'
  return 'Nếu nút không mở hộp thoại, xem hướng dẫn trong Docs.'
}
function Swatch({ id, name, background, dots = [] }: { id: string; name: string; background: string; dots?: string[] }) {
  return (
    <label>
      <input type="radio" name="theme" value={id} checked={useUserData().prefs.theme === id} onChange={() => setTheme(id)} />
      <i style={{ background }}>
        {dots.map((color, i) => (
          <u style={{ background: color }} key={i} />
        ))}
      </i>
      <span>{name}</span>
    </label>
  )
}
