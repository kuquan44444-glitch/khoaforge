import { AnalyticsChoice } from '../../components/analytics'
import { Legal } from '../../components/legal'
import { describe } from '../../lib/site'

export const metadata = describe('/privacy/', 'Chính sách quyền riêng tư', 'KhoSkill xử lý dữ liệu cá nhân nào, để làm gì, và bạn có quyền gì.')
export default function PrivacyPage() {
  return (
    <Legal file="PRIVACY.md">
      <AnalyticsChoice />
    </Legal>
  )
}
