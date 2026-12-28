import type { Metadata, Viewport } from 'next'
import { Host_Grotesk } from 'next/font/google'
import type { ReactNode } from 'react'
import { AppProviders } from '@/components/providers/app-providers'
import { buildPageSocialMetadata, getSiteOrigin, SITE_METADATA } from '@/shared/site-metadata'
import './css/globals.css'

const hostGrotesk = Host_Grotesk({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-host-grotesk'
})

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#FFFFFF' },
    { media: '(prefers-color-scheme: dark)', color: '#000000' }
  ]
}

export const metadata: Metadata = {
  metadataBase: new URL(getSiteOrigin()),
  title: {
    default: SITE_METADATA.name,
    template: `%s | ${SITE_METADATA.name}`
  },
  description: SITE_METADATA.description,
  applicationName: SITE_METADATA.name,
  category: SITE_METADATA.category,
  keywords: [...SITE_METADATA.keywords],
  authors: [{ name: SITE_METADATA.name }],
  creator: SITE_METADATA.name,
  publisher: SITE_METADATA.name,
  formatDetection: {
    telephone: false,
    email: false,
    address: false
  },
  appleWebApp: {
    capable: true,
    title: SITE_METADATA.shortName,
    statusBarStyle: 'default'
  },
  ...buildPageSocialMetadata({
    title: SITE_METADATA.homeTitle,
    description: SITE_METADATA.description,
    url: '/'
  })
}

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html
      lang={SITE_METADATA.language}
      className={hostGrotesk.variable}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <head>
        <meta name="text-scale" content="scale" />
      </head>
      <body className="min-h-dvh">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  )
}
