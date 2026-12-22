export type SecurityHeadersOptions = {
  isProduction: boolean
  hstsMaxAge: number
}

export type SecurityHeaderEntry = {
  key: string
  value: string
}

export function buildSecurityHeaders(options: SecurityHeadersOptions): SecurityHeaderEntry[] {
  const headers: SecurityHeaderEntry[] = [
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
    { key: 'X-DNS-Prefetch-Control', value: 'off' }
  ]

  if (options.isProduction && options.hstsMaxAge > 0) {
    headers.push({
      key: 'Strict-Transport-Security',
      value: `max-age=${options.hstsMaxAge}; includeSubDomains`
    })
  }

  return headers
}
