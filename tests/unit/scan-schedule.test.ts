import { describe, expect, it } from 'vitest'
import { governancePolicyFormSchema } from '@/shared/ops-schemas'
import {
  formatScanIntervalLabel,
  resolveScanIntervalMinutes,
  splitScanIntervalMinutes
} from '@/shared/scan-schedule'

const basePolicy = {
  proactiveScanEnabled: true,
  maxPoAmountIdr: 5000000,
  maxDiscountPercent: 30,
  managerMaxPoAmountIdr: 1000000,
  managerMaxDiscountPercent: 15,
  autoRestockEnabled: false,
  autoRestockMaxOrderIdr: 500000,
  autoRestockDailyMaxIdr: 1500000
}

describe('Jadwal pemeriksaan asisten kustom (menit, jam, hari)', () => {
  it('memisahkan interval preset dan kustom ke nilai form', () => {
    expect(splitScanIntervalMinutes(1440)).toEqual({
      schedulePreset: '1440',
      customIntervalValue: '1',
      customIntervalUnit: 'days'
    })
    expect(splitScanIntervalMinutes(15)).toEqual({
      schedulePreset: 'custom',
      customIntervalValue: '15',
      customIntervalUnit: 'minutes'
    })
    expect(splitScanIntervalMinutes(720)).toEqual({
      schedulePreset: 'custom',
      customIntervalValue: '12',
      customIntervalUnit: 'hours'
    })
    expect(splitScanIntervalMinutes(7200)).toEqual({
      schedulePreset: 'custom',
      customIntervalValue: '5',
      customIntervalUnit: 'days'
    })
  })

  it('menghitung dan memformat interval pemeriksaan', () => {
    expect(resolveScanIntervalMinutes('360', '', 'hours')).toBe(360)
    expect(resolveScanIntervalMinutes('custom', '15', 'minutes')).toBe(15)
    expect(resolveScanIntervalMinutes('custom', '12', 'hours')).toBe(720)
    expect(resolveScanIntervalMinutes('custom', '5', 'days')).toBe(7200)
    expect(resolveScanIntervalMinutes('custom', '0', 'minutes')).toBeNull()
    expect(resolveScanIntervalMinutes('custom', '2.5', 'hours')).toBeNull()

    expect(formatScanIntervalLabel(15)).toBe('Setiap 15 menit')
    expect(formatScanIntervalLabel(720)).toBe('Setiap 12 jam')
    expect(formatScanIntervalLabel(1440)).toBe('Setiap hari (24 jam)')
    expect(formatScanIntervalLabel(7200)).toBe('Setiap 5 hari')
    expect(formatScanIntervalLabel(10080)).toBe('Seminggu sekali (7 hari)')
  })

  it('memvalidasi rentang interval kustom di governancePolicyFormSchema', () => {
    expect(
      governancePolicyFormSchema.safeParse({
        ...basePolicy,
        schedulePreset: 'custom',
        customIntervalValue: '15',
        customIntervalUnit: 'minutes'
      }).success
    ).toBe(true)
    expect(
      governancePolicyFormSchema.safeParse({
        ...basePolicy,
        schedulePreset: 'custom',
        customIntervalValue: '4',
        customIntervalUnit: 'minutes'
      }).success
    ).toBe(false)
    expect(
      governancePolicyFormSchema.safeParse({
        ...basePolicy,
        schedulePreset: 'custom',
        customIntervalValue: '30',
        customIntervalUnit: 'days'
      }).success
    ).toBe(true)
    expect(
      governancePolicyFormSchema.safeParse({
        ...basePolicy,
        schedulePreset: 'custom',
        customIntervalValue: '31',
        customIntervalUnit: 'days'
      }).success
    ).toBe(false)
    expect(
      governancePolicyFormSchema.safeParse({
        ...basePolicy,
        schedulePreset: '1440',
        customIntervalValue: '',
        customIntervalUnit: 'minutes'
      }).success
    ).toBe(true)
  })
})
