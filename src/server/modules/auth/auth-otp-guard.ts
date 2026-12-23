import 'server-only'
import { RateLimitError } from '@/server/api/errors'
import { buildOtpCooldownKey, OTP_RESEND_COOLDOWN_SECONDS } from '@/server/auth/better-auth-hooks'
import type { OtpEmailPurpose } from '@/server/mail/templates'
import { getCacheStore } from '@/server/cache'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import { getLogger } from '@/server/logging/logger'
import { APP_CONSTANTS } from '@/shared/constants'
import { forwardBetterAuthRequest } from './auth.service'

export async function guardAndForwardSendVerificationOtp(
  request: Request,
  input: { email: string; type: Exclude<OtpEmailPurpose, 'change-email'> },
  bindings: RuntimeBindings
): Promise<Response> {
  const normalizedEmail = input.email.trim().toLowerCase()
  const isSynthetic = normalizedEmail.endsWith(APP_CONSTANTS.SYNTHETIC_LOGIN_DOMAIN)
  const cache = getCacheStore(bindings.CACHE_KV, bindings)
  const cooldownKey = buildOtpCooldownKey(input.type, normalizedEmail)

  if (!isSynthetic) {
    try {
      const cooldownUntil = await cache.get<number>(cooldownKey)
      if (cooldownUntil && cooldownUntil > Date.now()) {
        throw new RateLimitError('Tunggu sebentar sebelum meminta kode verifikasi baru.')
      }
      await cache.set(
        cooldownKey,
        Date.now() + OTP_RESEND_COOLDOWN_SECONDS * 1000,
        OTP_RESEND_COOLDOWN_SECONDS
      )
    } catch (error) {
      if (error instanceof RateLimitError) {
        throw error
      }
      getLogger().warn({ err: error }, 'Gagal memeriksa cooldown OTP di cache')
    }
  }

  const clonedRequest = new Request(request.url, {
    method: request.method,
    headers: request.headers,
    body: JSON.stringify({ email: normalizedEmail, type: input.type })
  })
  const response = await forwardBetterAuthRequest(clonedRequest, bindings)

  if (!response.ok && !isSynthetic) {
    try {
      await cache.delete(cooldownKey)
    } catch (error) {
      getLogger().warn({ err: error }, 'Gagal membersihkan cooldown OTP pasca error')
    }
  }

  return response
}
