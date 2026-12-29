'use client'

import { safeStorage } from '@/lib/safe-storage'

const SOUND_PREF_KEY = 'nadi:notification-sound'

export type AdminAlertSoundKind = 'failure' | 'system'

const SOUND_SOURCES: Record<AdminAlertSoundKind, string> = {
  failure: '/notifikasi-gagal.wav',
  system: '/notifikasi-sistem.wav'
}

const audioCache = new Map<AdminAlertSoundKind, HTMLAudioElement>()

export function isAdminAlertSoundEnabled(): boolean {
  return safeStorage.get(SOUND_PREF_KEY, 'local') !== 'false'
}

export function setAdminAlertSoundEnabled(enabled: boolean): void {
  safeStorage.set(SOUND_PREF_KEY, enabled ? 'true' : 'false', 'local')
}

export async function playAdminAlertSound(kind: AdminAlertSoundKind): Promise<void> {
  if (typeof Audio === 'undefined' || !isAdminAlertSoundEnabled()) return
  let audio = audioCache.get(kind)
  if (!audio) {
    audio = new Audio(SOUND_SOURCES[kind])
    audio.preload = 'auto'
    audioCache.set(kind, audio)
  }
  try {
    audio.currentTime = 0
    await audio.play()
  } catch {
    return
  }
}
