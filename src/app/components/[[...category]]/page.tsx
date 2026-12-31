import { Explorer } from '../../../components/explorer'
import { Intro } from '../../../components/section'
import { CATEGORIES, COMPONENTS, toCard } from '../../../lib/catalog'
import { categoryPath } from '../../../lib/routes'
import { describe } from '../../../lib/site'
import { slug } from '../../../lib/text'

type Props = PageProps<'/components/[[...category]]'>
export const dynamicParams = false
export const generateStaticParams = () => [{ category: [] as string[] }, ...CATEGORIES.map((name) => ({ category: [slug(name)] }))]
const categoryOf = async ({ params }: Props) => {
  const [wanted] = (await params).category ?? []
  return CATEGORIES.find((name) => slug(name) === wanted)
}
export async function generateMetadata(props: Props) {
  const category = await categoryOf(props)
  if (!category) return describe('/components/', 'Components')
  const names = COMPONENTS.filter((v) => v.category === category).map((v) => v.name)
  return describe(categoryPath(category), category, `${category} components: ${names.join(', ')}.`)
}
export default async function ComponentsPage(props: Props) {
  const category = await categoryOf(props)
  const cards = (category ? COMPONENTS.filter((v) => v.category === category) : COMPONENTS).map(toCard)
  return (
    <>
      <Intro title="Components">Tìm mẫu phù hợp, thử trực tiếp và sao chép mã.</Intro>
      <Explorer cards={cards} category={category} categories={CATEGORIES} />
    </>
  )
}
