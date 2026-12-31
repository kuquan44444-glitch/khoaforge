import type { Metadata } from 'next'
export const SITE = 'https://khoskill.pages.dev'
export const REPOSITORY = 'https://github.com/dangkhoa2004/KhoaForge'
export const DESCRIPTION = 'Khám phá và tùy chỉnh thư viện UI Components, Templates, Themes và SVG Icons của KhoSkill.'
export const pageURL = (path: string) => SITE + path

// The title, description and address of a page for browsers, search engines and link previews.
export function describe(path: string, title: string, description = DESCRIPTION): Metadata {
  return {
    title,
    description,
    alternates: { canonical: pageURL(path) },
    openGraph: { title, description, url: pageURL(path), siteName: 'KhoSkill', locale: 'vi_VN', type: 'website' },
  }
}
// A page that only makes sense for the visitor who opens it, so search engines leave it out.
export const describePrivate = (path: string, title: string, description: string): Metadata => ({ ...describe(path, title, description), robots: { index: false } })
