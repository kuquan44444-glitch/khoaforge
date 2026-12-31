import NextLink from 'next/link'

export function Logo({ current }: { current?: boolean }) {
  return (
    <NextLink className="logo" href="/" aria-current={current ? 'page' : undefined} aria-label="KhoSkill">
      <span className="logo-word">Kho<span>Skill</span></span>
    </NextLink>
  )
}
