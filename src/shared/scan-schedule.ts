import { z } from 'zod'
import {
  SCAN_INTERVAL_MAX_HOURS,
  SCAN_INTERVAL_MAX_MINUTES,
  SCAN_INTERVAL_MIN_HOURS,
  SCAN_INTERVAL_MIN_MINUTES,
  type ScanIntervalUnit
} from './enums'

export const SCAN_SCHEDULE_PRESETS = ['360', '1440', '4320', '10080', 'custom'] as const
export type ScanSchedulePreset = (typeof SCAN_SCHEDULE_PRESETS)[number]

const PRESET_MINUTE_VALUES = new Set<number>([360, 1440, 4320, 10080])

export const scanIntervalHoursSchema = z
  .number()
  .int('Isi interval tanpa angka desimal.')
  .min(SCAN_INTERVAL_MIN_HOURS, 'Interval pemeriksaan minimal 1 jam.')
  .max(SCAN_INTERVAL_MAX_HOURS, 'Interval pemeriksaan maksimal 720 jam (30 hari).')

export const scanIntervalMinutesSchema = z
  .number()
  .int('Isi interval tanpa angka desimal.')
  .min(SCAN_INTERVAL_MIN_MINUTES, 'Interval pemeriksaan minimal 5 menit.')
  .max(SCAN_INTERVAL_MAX_MINUTES, 'Interval pemeriksaan maksimal 30 hari (43.200 menit).')

export function normalizeScanIntervalMinutes(
  minutes: number | null | undefined,
  fallbackHours: number
): number {
  const candidate = minutes ?? fallbackHours * 60
  return Number.isInteger(candidate) &&
    candidate >= SCAN_INTERVAL_MIN_MINUTES &&
    candidate <= SCAN_INTERVAL_MAX_MINUTES
    ? candidate
    : 1440
}

export function splitScanIntervalMinutes(minutes: number): {
  schedulePreset: ScanSchedulePreset
  customIntervalValue: string
  customIntervalUnit: ScanIntervalUnit
} {
  const schedulePreset: ScanSchedulePreset = PRESET_MINUTE_VALUES.has(minutes)
    ? (String(minutes) as ScanSchedulePreset)
    : 'custom'
  if (minutes >= 1440 && minutes % 1440 === 0) {
    return {
      schedulePreset,
      customIntervalValue: String(minutes / 1440),
      customIntervalUnit: 'days'
    }
  }
  if (minutes >= 60 && minutes % 60 === 0) {
    return {
      schedulePreset,
      customIntervalValue: String(minutes / 60),
      customIntervalUnit: 'hours'
    }
  }
  return { schedulePreset, customIntervalValue: String(minutes), customIntervalUnit: 'minutes' }
}

export function resolveScanIntervalMinutes(
  preset: ScanSchedulePreset,
  customValue: string,
  customUnit: ScanIntervalUnit
): number | null {
  if (preset !== 'custom') return Number(preset)
  const trimmed = customValue.trim()
  if (!/^\d+$/.test(trimmed)) return null
  const amount = Number(trimmed)
  if (!Number.isSafeInteger(amount) || amount < 1) return null
  if (customUnit === 'days') return amount * 1440
  if (customUnit === 'hours') return amount * 60
  return amount
}

export function computeNextScanDate(
  policy: { scanIntervalMinutes?: number | null; scanIntervalHours: number },
  now: Date
): Date {
  const minutes = normalizeScanIntervalMinutes(policy.scanIntervalMinutes, policy.scanIntervalHours)
  return new Date(now.getTime() + minutes * 60_000)
}

export function formatScanIntervalLabel(minutes: number): string {
  if (minutes === 1440) return 'Setiap hari (24 jam)'
  if (minutes === 10080) return 'Seminggu sekali (7 hari)'
  if (minutes > 1440 && minutes % 1440 === 0) {
    return `Setiap ${minutes / 1440} hari`
  }
  if (minutes >= 60 && minutes % 60 === 0) {
    return `Setiap ${minutes / 60} jam`
  }
  return `Setiap ${minutes} menit`
}
