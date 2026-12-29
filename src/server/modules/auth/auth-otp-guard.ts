import 'server-only'
import { RateLimitError } from '@/server/api/errors'
import { buildOtpCooldownKey, getOtpResendCooldownSeconds } from '@/server/auth/better-auth-hooks'
import { getCacheStore } from '@/server/cache'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import { getLogger } from '@/server/logging/logger'
import type { OtpEmailPurpose } from '@/server/mail/templates'
import { acquireAtomicCooldown, releaseAtomicCooldown } from '@/server/rate-limit/d1-store'
import { APP_CONSTANTS } from '@/shared/constants'
import { forwardBetterAuthJson } from './auth.service'

async function claimEmailCooldown(
  cooldownKey: string,
  bindings: RuntimeBindings,
  message: string
): Promise<void> {
  const cooldownSeconds = getOtpResendCooldownSeconds()
  const cooldownMs = cooldownSeconds * 1000
  if (bindings.DB) {
    try {
      const acquired = await acquireAtomicCooldown(bindings.DB, cooldownKey, cooldownMs)
      if (!acquired) {
        throw new RateLimitError(message)
      }
      return
    } catch (error) {
      if (error instanceof RateLimitError) throw error
      getLogger().warn({ err: error }, 'Gagal memeriksa cooldown email di D1, fallback ke cache')
    }
  }

  const cache = getCacheStore(bindings.CACHE_KV, bindings)
  try {
    const cooldownUntil = await cache.get<number>(cooldownKey)
    if (cooldownUntil && cooldownUntil > Date.now()) {
      throw new RateLimitError(message)
    }
    await cache.set(cooldownKey, Date.now() + cooldownMs, cooldownSeconds)
  } catch (error) {
    if (error instanceof RateLimitError) throw error
    getLogger().warn({ err: error }, 'Gagal memeriksa cooldown email di cache')
  }
}

async function releaseEmailCooldown(cooldownKey: string, bindings: RuntimeBindings): Promise<void> {
  if (bindings.DB) {
    try {
      await releaseAtomicCooldown(bindings.DB, cooldownKey)
    } catch (error) {
      getLogger().warn({ err: error }, 'Gagal membersihkan cooldown email di D1')
    }
  }
  try {
    await getCacheStore(bindings.CACHE_KV, bindings).delete(cooldownKey)
  } catch (error) {
    getLogger().warn({ err: error }, 'Gagal membersihkan cooldown email di cache')
  }
}

export async function guardAndForwardSendVerificationOtp(
  request: Request,
  input: { email: string; type: Exclude<OtpEmailPurpose, 'change-email'> },
  bindings: RuntimeBindings
): Promise<Response> {
  const normalizedEmail = input.email.trim().toLowerCase()
  const isSynthetic = normalizedEmail.endsWith(APP_CONSTANTS.SYNTHETIC_LOGIN_DOMAIN)
  const cooldownKey = buildOtpCooldownKey(input.type, normalizedEmail)

  if (!isSynthetic) {
    await claimEmailCooldown(
      cooldownKey,
      bindings,
      'Tunggu sebentar sebelum meminta kode verifikasi baru.'
    )
  }

  const response = await forwardBetterAuthJson(
    request,
    { email: normalizedEmail, type: input.type },
    bindings
  )

  if (!response.ok && !isSynthetic) {
    await releaseEmailCooldown(cooldownKey, bindings)
  }

  return response
}

export async function guardAndForwardPasswordReset(
  request: Request,
  input: { email: string; redirectTo?: string },
  bindings: RuntimeBindings
): Promise<Response> {
  const normalizedEmail = input.email.trim().toLowerCase()
  const isSynthetic = normalizedEmail.endsWith(APP_CONSTANTS.SYNTHETIC_LOGIN_DOMAIN)
  const cooldownKey = `pwd-reset-cooldown:${normalizedEmail}`

  if (!isSynthetic) {
    await claimEmailCooldown(
      cooldownKey,
      bindings,
      'Tunggu sebentar sebelum meminta tautan atur ulang kata sandi lagi.'
    )
  }

  const response = await forwardBetterAuthJson(
    request,
    {
      email: normalizedEmail,
      ...(input.redirectTo ? { redirectTo: input.redirectTo } : {})
    },
    bindings
  )

  if (!response.ok && !isSynthetic) {
    await releaseEmailCooldown(cooldownKey, bindings)
  }

  return response
}
