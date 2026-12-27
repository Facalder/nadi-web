import type { NextConfig } from 'next'
import { initOpenNextCloudflareForDev } from '@opennextjs/cloudflare'
import { buildSecurityHeaders } from './src/shared/security-headers'

const isProduction = process.env.NODE_ENV === 'production'
const hstsMaxAge = Number(process.env.SECURITY_HSTS_MAX_AGE ?? '31536000')
const useRemoteBindings = !isProduction && process.env.NADI_REMOTE_BINDINGS === 'true'
const ONE_DAY_MS = 24 * 60 * 60 * 1000

initOpenNextCloudflareForDev({
  remoteBindings: useRemoteBindings
})

const nextConfig: NextConfig = {
  experimental: {
    staleTimes: {
      dynamic: 300
    },
    turbopackGc: {
      rootTtlMs: ONE_DAY_MS
    },
    turbopackStaleOutputMaxAge: ONE_DAY_MS
  },
  images: {
    formats: ['image/avif', 'image/webp']
  },
  async redirects() {
    return [
      {
        source: '/dashboard/:role/persetujuan/saran',
        destination: '/dashboard/:role/persetujuan',
        permanent: false
      }
    ]
  },
  async headers() {
    const noIndexHeader = [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }]
    return [
      {
        source: '/(.*)',
        headers: buildSecurityHeaders({
          isProduction,
          hstsMaxAge: Number.isFinite(hstsMaxAge) ? hstsMaxAge : 31536000
        })
      },
      { source: '/dasbor/:path*', headers: noIndexHeader },
      { source: '/persiapan/:path*', headers: noIndexHeader },
      { source: '/verifikasi-email', headers: noIndexHeader },
      { source: '/atur-ulang-kata-sandi', headers: noIndexHeader },
      { source: '/ganti-kata-sandi', headers: noIndexHeader },
      { source: '/lupa-kata-sandi', headers: noIndexHeader }
    ]
  }
}

export default nextConfig
