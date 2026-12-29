'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import { safeStorage } from '@/lib/safe-storage'
import { getPublicEnv } from '@/shared/env'

export const RESEND_COOLDOWN_SECONDS = getPublicEnv().NEXT_PUBLIC_OTP_RESEND_COOLDOWN_SECONDS
export const PENDING_VERIFY_EMAIL_KEY = 'pending_verify_email'
export const OTP_COOLDOWN_PREFIX = 'otp_cooldown:'
export const NOOP_SUBSCRIBE = () => () => {}

function readCooldownExpiry(email: string): number {
  if (!email) return 0
  const raw = safeStorage.get(`${OTP_COOLDOWN_PREFIX}${email.toLowerCase()}`, 'session')
  const parsed = raw ? Number(raw) : 0
  return Number.isFinite(parsed) ? parsed : 0
}

export function useCooldownTicker(email: string) {
  const [tickNow, setTickNow] = useState(0)
  const [overrideExpiry, setOverrideExpiry] = useState<{ email: string; expiresAt: number } | null>(
    null
  )
  const storedExpiryRaw = useSyncExternalStore(
    NOOP_SUBSCRIBE,
    () => (email ? String(readCooldownExpiry(email)) : '0'),
    () => '0'
  )
  const activeExpiry =
    overrideExpiry?.email === email ? overrideExpiry.expiresAt : Number(storedExpiryRaw)
  const cooldown =
    activeExpiry > 0 && tickNow > 0 ? Math.max(0, Math.ceil((activeExpiry - tickNow) / 1000)) : 0

  useEffect(() => {
    if (!email || activeExpiry <= 0) return
    const immediate = window.setTimeout(() => setTickNow(Date.now()), 0)
    const interval = window.setInterval(() => {
      const now = Date.now()
      setTickNow(now)
      if (now >= activeExpiry) window.clearInterval(interval)
    }, 1000)
    return () => {
      window.clearTimeout(immediate)
      window.clearInterval(interval)
    }
  }, [activeExpiry, email])

  function startCooldown(
    targetEmail: string,
    seconds = getPublicEnv().NEXT_PUBLIC_OTP_RESEND_COOLDOWN_SECONDS
  ) {
    const expiresAt = Date.now() + seconds * 1000
    safeStorage.set(
      `${OTP_COOLDOWN_PREFIX}${targetEmail.toLowerCase()}`,
      String(expiresAt),
      'session'
    )
    setOverrideExpiry({ email: targetEmail, expiresAt })
    setTickNow(Date.now())
  }

  return { cooldown, startCooldown }
}

export async function readClipboardOtp(): Promise<{ digits?: string; error?: string }> {
  try {
    const digits = (await navigator.clipboard.readText()).replace(/\D/g, '').slice(0, 6)
    return digits ? { digits } : { error: 'Tidak ditemukan angka kode di clipboard.' }
  } catch {
    return { error: 'Akses clipboard ditolak browser. Tempel langsung pada kotak kode.' }
  }
}
