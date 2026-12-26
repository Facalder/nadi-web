'use client'

import { safeStorage } from '@/lib/safe-storage'
import type { NotificationCategory } from '@/shared/enums'

const SOUND_PREF_KEY = 'nadi:notification-sound'
const SOUND_SRC = '/notifikasi-sistem.wav'
const KITCHEN_PATH = '/dapur'

let sharedAudio: HTMLAudioElement | null = null

export function isNotificationSoundEnabled(): boolean {
  return safeStorage.get(SOUND_PREF_KEY, 'local') !== 'false'
}

export function setNotificationSoundEnabled(enabled: boolean): void {
  safeStorage.set(SOUND_PREF_KEY, enabled ? 'true' : 'false', 'local')
}

export function shouldPlaySound(
  categories: readonly NotificationCategory[],
  pathname: string
): boolean {
  const onKitchenBoard = pathname.endsWith(KITCHEN_PATH)
  return categories.some((category) => !(onKitchenBoard && category === 'pos_kitchen'))
}

export async function playNotificationSound(): Promise<void> {
  if (typeof Audio === 'undefined' || !isNotificationSoundEnabled()) return
  if (!sharedAudio) {
    sharedAudio = new Audio(SOUND_SRC)
    sharedAudio.preload = 'auto'
  }
  try {
    sharedAudio.currentTime = 0
    await sharedAudio.play()
  } catch {
    return
  }
}
