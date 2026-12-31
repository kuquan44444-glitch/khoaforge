import NextLink from 'next/link'

export function Logo({ current }: { current?: boolean }) {
  return (
    <NextLink className="logo" href="/" aria-current={current ? 'page' : undefined}>
      <svg width="33" height="33" aria-hidden="true" viewBox="0 0 36 36">
        <path fill="#a38aff" d="M2 5 10 2v19L2 31zm11 10L25 2h10L7 34H1z" />
        <path fill="#8662ff" d="m16 23 6-7 13 18H24z" />
      </svg>
      KhoSkill
    </NextLink>
  )
}
