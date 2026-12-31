import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import { Analytics } from '../components/analytics'
import { AskDialog } from '../components/ask'
import { ColorDialog } from '../components/color-field'
import { Footer } from '../components/footer'
import { Header } from '../components/header'
import { Matrix } from '../components/matrix'
import { PageLoading } from '../components/page-loading'
import { ModalHost } from '../components/modal'
import { SelectMenu } from '../components/select'
import { SiteEffects } from '../components/site-effects'
import { SkipLink } from '../components/skip-link'
import { Toast } from '../components/toast'
import { headScript } from '../lib/head-script'
import { LangProvider } from '../lib/lang'
import { MOTION_CSS } from '../lib/motion/icons'
import { BASE } from '../lib/routes'
import { DESCRIPTION, SITE } from '../lib/site'
import '../fonts/be-vietnam-pro.css'
import './globals.css'
import './gallery.css'
import './motion.css'

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: 'KhoSkill — Design. Build. Create.', template: '%s · KhoSkill' },
  description: DESCRIPTION,
  manifest: BASE + '/manifest.webmanifest',
  icons: { icon: BASE + '/icons/icon.svg', apple: BASE + '/icons/apple-touch-icon.png' },
  appleWebApp: { capable: true, title: 'KhoSkill' },
}
export const viewport: Viewport = { themeColor: '#0a0a0a' }

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi" data-theme="dark" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: headScript() }} />
        <style dangerouslySetInnerHTML={{ __html: MOTION_CSS }} />
      </head>
      <body className="text-ink antialiased">
        <LangProvider>
        <SkipLink />
        <Header />
        <PageLoading />
        <main className="wrap" tabIndex={-1}>
          {children}
        </main>
        <Footer />
        <Matrix />
        <ModalHost />
        <ColorDialog />
        <SelectMenu />
        <AskDialog />
        <Toast />
        <Analytics />
        <SiteEffects />
        </LangProvider>
      </body>
    </html>
  )
}
