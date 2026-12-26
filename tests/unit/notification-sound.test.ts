import { describe, expect, it } from 'vitest'
import { shouldPlaySound } from '@/features/notifications/hooks/notification-sound'

describe('notification sound', () => {
  it('stays quiet for kitchen orders on the kitchen board only', () => {
    expect(shouldPlaySound([], '/dasbor/pemilik')).toBe(false)
    expect(shouldPlaySound(['pos_kitchen'], '/dasbor/pemilik')).toBe(true)
    expect(shouldPlaySound(['pos_kitchen'], '/dasbor/pemilik/dapur')).toBe(false)
    expect(shouldPlaySound(['pos_kitchen', 'stock_alert'], '/dasbor/pemilik/dapur')).toBe(true)
  })
})
