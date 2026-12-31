import { MembersPage } from '../../components/account/members'
import { GeneratorLoader } from '../../components/generator/loader'
import { describe } from '../../lib/site'

const TITLE = 'KhoSkill Generator – Project Starter Generator'
export const metadata = {
  ...describe('/generator/', TITLE, 'Generate customized project starters with selected frameworks, dependencies, and complete source code.'),
  title: { absolute: TITLE },
}
export default function GeneratorPage() {
  return (
    <MembersPage>
      <GeneratorLoader />
    </MembersPage>
  )
}
