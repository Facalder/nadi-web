import type { NextConfig } from 'next'
import { initOpenNextCloudflareForDev } from '@opennextjs/cloudflare'
import { buildSecurityHeaders } from './src/shared/security-headers'

const isProduction = process.env.NODE_ENV === 'production'
const hstsMaxAge = Number(process.env.SECURITY_HSTS_MAX_AGE ?? '31536000')
const useRemoteBindings = !isProduction && process.env.NADI_REMOTE_BINDINGS === 'true'
const ONE_DAY_MS = 24 * 60 * 60 * 1000
const LOCAL_DEV_HOSTS = new Set(['localhost', '127.0.0.1'])

function resolveDevHostnames(rawValues: Array<string | undefined>): string[] {
  const hostnames = new Set<string>()
  for (const raw of rawValues) {
    if (!raw) continue
    for (const part of raw.split(',')) {
      const entry = part.trim()
      if (!entry) continue
      const hostname = extractHostname(entry)
      if (hostname && !LOCAL_DEV_HOSTS.has(hostname)) {
        hostnames.add(hostname)
      }
    }
  }
  return Array.from(hostnames)
}

function extractHostname(entry: string): string {
  try {
    return new URL(entry).hostname
  } catch {
    return entry
  }
}

initOpenNextCloudflareForDev({
  remoteBindings: useRemoteBindings
})

const nextConfig: NextConfig = {
  allowedDevOrigins: isProduction
    ? []
    : resolveDevHostnames([
        process.env.DEV_ALLOWED_ORIGINS,
        process.env.NEXT_PUBLIC_APP_URL,
        process.env.BETTER_AUTH_URL
      ]),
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
    const privateNoStoreHeaders = [
      { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
      { key: 'Cache-Control', value: 'no-store, no-cache, must-revalidate, private' },
      { key: 'CDN-Cache-Control', value: 'no-store' },
      { key: 'Cloudflare-CDN-Cache-Control', value: 'no-store' },
      { key: 'Pragma', value: 'no-cache' },
      { key: 'Vary', value: 'Cookie' }
    ]
    return [
      {
        source: '/(.*)',
        headers: buildSecurityHeaders({
          isProduction,
          hstsMaxAge: Number.isFinite(hstsMaxAge) ? hstsMaxAge : 31536000
        })
      },
      { source: '/dasbor/:path*', headers: privateNoStoreHeaders },
      { source: '/persiapan/:path*', headers: privateNoStoreHeaders },
      { source: '/masuk', headers: privateNoStoreHeaders },
      { source: '/daftar', headers: privateNoStoreHeaders },
      { source: '/verifikasi-email', headers: privateNoStoreHeaders },
      { source: '/atur-ulang-kata-sandi', headers: privateNoStoreHeaders },
      { source: '/ganti-kata-sandi', headers: privateNoStoreHeaders },
      { source: '/lupa-kata-sandi', headers: privateNoStoreHeaders }
    ]
  }
}

export default nextConfig
