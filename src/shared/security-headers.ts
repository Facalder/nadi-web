export type SecurityHeadersOptions = {
  isProduction: boolean
  hstsMaxAge: number
}

export type SecurityHeaderEntry = {
  key: string
  value: string
}

export function buildSecurityHeaders(options: SecurityHeadersOptions): SecurityHeaderEntry[] {
  const scriptSrc = options.isProduction
    ? "script-src 'self' 'unsafe-inline'"
    : "script-src 'self' 'unsafe-inline' 'unsafe-eval'"
  const csp = [
    "default-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    scriptSrc,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "worker-src 'self'",
    "manifest-src 'self'"
  ].join('; ')

  const headers: SecurityHeaderEntry[] = [
    { key: 'Content-Security-Policy', value: csp },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(self)' },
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
