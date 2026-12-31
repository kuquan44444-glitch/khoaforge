import { Legal } from '../../components/legal'
import { describe } from '../../lib/site'

export const metadata = describe('/licenses/', 'Giấy phép và ghi công', 'Giấy phép của KhoSkill và các thành phần của bên thứ ba.')
export default function LicensesPage() {
  return <Legal file="THIRD_PARTY.md" />
}
