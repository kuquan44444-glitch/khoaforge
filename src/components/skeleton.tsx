import type { ReactNode } from 'react'

// Grey shapes in the place of content that is still loading. They have the size of the real parts,
// so nothing moves when those arrive.
const many = (count: number, render: (i: number) => ReactNode) => Array.from({ length: count }, (_, i) => render(i))

export const Bone = ({ className = '' }: { className?: string }) => <span className={'bone block ' + className} />

export function CardsSkeleton({ count = 8, template }: { count?: number; template?: boolean }) {
  return (
    <div className="cards" aria-hidden="true" data-skeleton>
      {many(count, (i) => (
        <div className="min-w-0" key={i}>
          <div className="stage" />
          <Bone className="h-4 w-3/5 mt-5" />
          <Bone className="h-3 w-2/5 mt-3" />
          {template && <Bone className="h-9 w-4/5 mt-4" />}
        </div>
      ))}
    </div>
  )
}
export function RowsSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-3 p-3" aria-hidden="true" data-skeleton>
      {many(count, (i) => (
        <Bone className="h-12" key={i} />
      ))}
    </div>
  )
}
export function DetailSkeleton({ title }: { title?: string }) {
  return (
    <div aria-hidden="true" data-skeleton>
      <Bone className="h-4 w-24 mt-10" />
      <div className="toolbar my-6">
        <div className="grow">
          {title ? <p className="display text-3xl md:text-4xl">{title}</p> : <Bone className="h-10 w-3/5 max-w-md" />}
          <Bone className="h-4 w-2/5 max-w-48 mt-3" />
        </div>
        <Bone className="h-11 w-36" />
      </div>
      <div className="box !p-0 overflow-hidden">
        <div className="p-3 border-b border-line">
          <Bone className="h-9 w-2/5" />
        </div>
        <div className="canvas" data-size="desktop">
          <div className="device">
            <div className="screen" />
          </div>
        </div>
      </div>
    </div>
  )
}
export function GeneratorSkeleton() {
  return (
    <div className="grid lg:grid-cols-2 gap-5 items-start" aria-hidden="true" data-skeleton>
      <div className="grid gap-5">
        {many(3, (i) => (
          <div className="box grid gap-4" key={i}>
            <Bone className="h-6 w-2/5" />
            <Bone className="h-11" />
            <Bone className="h-28" />
          </div>
        ))}
      </div>
      <div className="box hidden lg:block">
        <Bone className="h-9 w-3/5" />
        <Bone className="h-[60vh] mt-4" />
      </div>
    </div>
  )
}
function Filters({ count }: { count: number }) {
  return (
    <div className="flex flex-wrap gap-3 mb-8">
      <Bone className="h-11 grow basis-56" />
      {many(count, (i) => (
        <Bone className="h-11 w-36" key={i} />
      ))}
    </div>
  )
}
const Boxes = ({ count, className, box }: { count: number; className: string; box: string }) => (
  <div className={'grid gap-4 ' + className}>{many(count, (i) => <Bone className={box} key={i} />)}</div>
)

const TITLES: Record<string, string> = {
  components: 'Components',
  templates: 'Templates',
  themes: 'Themes',
  icons: 'Icons',
  badges: 'Badges',
  bookmarks: 'Đã lưu',
  docs: 'Docs',
  generator: 'KhoSkill Generator',
}
const BODIES: Record<string, () => ReactNode> = {
  components: () => <><Filters count={3} /><CardsSkeleton /></>,
  bookmarks: () => <><Filters count={3} /><CardsSkeleton /></>,
  templates: () => <CardsSkeleton template />,
  themes: () => <Boxes count={9} className="sm:grid-cols-2 lg:grid-cols-3" box="h-52" />,
  icons: () => <><Filters count={4} /><Boxes count={20} className="grid-cols-2 sm:grid-cols-3 lg:grid-cols-5" box="h-36" /></>,
  badges: () => <><Filters count={2} /><Boxes count={12} className="sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" box="h-40" /></>,
  generator: () => <GeneratorSkeleton />,
}
// What a page looks like before it is there.
export function PageSkeleton({ path, title }: { path: string; title?: string }) {
  const page = path.split('/')[1] ?? ''
  if (['component', 'template', 'local'].includes(page)) return <DetailSkeleton title={title} />
  return (
    <>
      <div className="intro">
        {TITLES[page] ? <p className="display skeleton-title">{TITLES[page]}</p> : <Bone className="h-14 w-3/5 max-w-lg" />}
        <Bone className="h-4 w-4/5 max-w-sm mt-5" />
      </div>
      {BODIES[page]?.() ?? <Boxes count={6} className="sm:grid-cols-2" box="h-44" />}
    </>
  )
}
