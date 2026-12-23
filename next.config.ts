import type { NextConfig } from 'next'
import { initOpenNextCloudflareForDev } from '@opennextjs/cloudflare'
import { buildSecurityHeaders } from './src/shared/security-headers'

const isProduction = process.env.NODE_ENV === 'production'
const hstsMaxAge = Number(process.env.SECURITY_HSTS_MAX_AGE ?? '31536000')

initOpenNextCloudflareForDev({
  remoteBindings: !isProduction && process.env.CI !== 'true'
})

const nextConfig: NextConfig = {
  images: {
    formats: ['image/avif', 'image/webp']
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: buildSecurityHeaders({
          isProduction,
          hstsMaxAge: Number.isFinite(hstsMaxAge) ? hstsMaxAge : 31536000
        })
      }
    ]
  }
}

export default nextConfig
