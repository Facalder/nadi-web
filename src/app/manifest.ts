import type { MetadataRoute } from 'next'
import { ROUTES } from '@/shared/routes'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Nadi Web',
    short_name: 'Nadi',
    description: 'Sistem operasional toko, kasir, dapur, stok, dan asisten keputusan.',
    start_url: ROUTES.DASHBOARD,
    display: 'standalone',
    background_color: '#FFFFFF',
    theme_color: '#0055FF',
    icons: [
      {
        src: '/nadipos-logo-mark.png',
        sizes: '192x192',
        type: 'image/png'
      },
      {
        src: '/nadipos-logo-mark.png',
        sizes: '512x512',
        type: 'image/png'
      }
    ]
  }
}
