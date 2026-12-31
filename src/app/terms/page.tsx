import { Legal } from '../../components/legal'
import { describe } from '../../lib/site'

export const metadata = describe('/terms/', 'Điều khoản sử dụng', 'Điều kiện khi dùng thư viện, Generator và tài khoản KhoSkill.')
export default function TermsPage() {
  return <Legal file="TERMS.md" />
}
