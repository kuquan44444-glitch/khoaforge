'use client'
import { Link } from '../link'

// Asks for the terms and for the data one by one, and nothing is ticked beforehand.
export interface Agreement {
  terms: boolean
  data: boolean
}
export const NOTHING_AGREED: Agreement = { terms: false, data: false }
export const agreedToAll = ({ terms, data }: Agreement) => terms && data
export const ASK_TO_AGREE = 'Hãy đọc và đánh dấu hai ô đồng ý trước khi tiếp tục.'

export function Consent({ value, onChange }: { value: Agreement; onChange: (value: Agreement) => void }) {
  return (
    <div className="grid gap-3">
      <label className="account-agree">
        <input type="checkbox" name="agree-terms" checked={value.terms} onChange={(e) => onChange({ ...value, terms: e.target.checked })} />
        <span>
          Tôi đồng ý với <Link href="/terms/">Điều khoản sử dụng</Link>. Tôi từ đủ 16 tuổi, hoặc cha, mẹ hay người giám hộ của tôi đã đồng ý.
        </span>
      </label>
      <label className="account-agree">
        <input type="checkbox" name="agree-data" checked={value.data} onChange={(e) => onChange({ ...value, data: e.target.checked })} />
        <span>
          Tôi đồng ý để KhoSkill xử lý email, hồ sơ, mục đã lưu và lượt thích của tôi để cung cấp tài khoản, gồm việc lưu trên máy chủ của Google ngoài Việt Nam, theo <Link href="/privacy/">Chính sách quyền riêng tư</Link>.
        </span>
      </label>
    </div>
  )
}
