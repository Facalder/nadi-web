import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { AppProviders } from '@/components/providers/app-providers'
import './css/globals.css'

export const metadata: Metadata = {
  title: 'Nadi Web',
  description: 'Fondasi aplikasi web full-stack di atas Next.js, Hono, Cloudflare D1, dan KV'
}

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="id" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <meta name="color-scheme" content="light dark" />
        <meta name="text-scale" content="scale" />
      </head>
      <body className="min-h-dvh">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  )
}
