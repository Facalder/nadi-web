import type { Metadata } from 'next'
import { getPublicEnv } from './env'

export const SITE_METADATA = {
  name: 'Nadi Web',
  wordmark: 'nadi',
  shortName: 'Nadi',
  homeTitle: 'Nadi Web: Kasir, Stok Menu & Rekap Harian',
  description: 'Kasir, stok menu, dan perkiraan ramai untuk usaha makanan dan minuman.',
  footerSummary: 'Kasir, stok menu, rekap harian, dan perkiraan ramai dalam satu tempat.',
  locale: 'id_ID',
  language: 'id',
  category: 'business',
  copyrightYear: 2026,
  lastPolicyUpdate: '2026-12-28',
  logoPath: '/nadipos-logo.svg',
  ogImagePath: '/og-image.png',
  ogImageAlt: 'Nadi Web: kasir, stok menu, dan perkiraan ramai untuk usaha makanan dan minuman.',
  ogImageWidth: 1200,
  ogImageHeight: 630,
  keywords: [
    'kasir',
    'POS',
    'stok menu',
    'rekap harian',
    'usaha makanan dan minuman',
    'perkiraan ramai',
    'UMKM'
  ]
} as const

export const DEFAULT_OG_IMAGE = {
  url: SITE_METADATA.ogImagePath,
  width: SITE_METADATA.ogImageWidth,
  height: SITE_METADATA.ogImageHeight,
  type: 'image/png',
  alt: SITE_METADATA.ogImageAlt
} as const

export function buildPageSocialMetadata(params: {
  title: string
  description: string
  url: string
}): Pick<Metadata, 'openGraph' | 'twitter'> {
  return {
    openGraph: {
      type: 'website',
      locale: SITE_METADATA.locale,
      siteName: SITE_METADATA.name,
      title: params.title,
      description: params.description,
      url: params.url,
      images: [{ ...DEFAULT_OG_IMAGE }]
    },
    twitter: {
      card: 'summary_large_image',
      title: params.title,
      description: params.description,
      images: [{ ...DEFAULT_OG_IMAGE }]
    }
  }
}

export const NO_INDEX_ROBOTS: NonNullable<Metadata['robots']> = {
  index: false,
  follow: false
}

export const DISALLOWED_CRAWL_PATHS = [
  '/api/',
  '/dasbor/',
  '/persiapan/',
  '/verifikasi-email',
  '/atur-ulang-kata-sandi',
  '/ganti-kata-sandi',
  '/lupa-kata-sandi'
] as const

export function getSiteOrigin(): string {
  return new URL(getPublicEnv().NEXT_PUBLIC_APP_URL).origin
}

export function buildAbsoluteSiteUrl(pathname: string): string {
  return new URL(pathname, `${getSiteOrigin()}/`).toString()
}
