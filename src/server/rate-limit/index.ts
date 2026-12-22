import 'server-only'
import type { Context } from 'hono'

export function extractClientIp(c: Context, trustProxyHeaders: boolean): string {
  const cfIp = c.req.header('cf-connecting-ip')?.trim()
  if (cfIp) {
    return cfIp.slice(0, 64)
  }

  if (trustProxyHeaders) {
    const forwarded = c.req.header('x-forwarded-for')?.split(',')[0]?.trim()
    if (forwarded) {
      return forwarded.slice(0, 64)
    }
    const realIp = c.req.header('x-real-ip')?.trim()
    if (realIp) {
      return realIp.slice(0, 64)
    }
  }

  return 'anonymous'
}
