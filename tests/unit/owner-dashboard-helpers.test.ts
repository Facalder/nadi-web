import { describe, expect, it } from 'vitest'
import { buildLikePattern } from '@/server/api/module-helpers'
import {
  cleanParams,
  formatBusinessDateKey,
  formatBusinessType,
  getInitials
} from '@/shared/format'

describe('owner dashboard shared helpers', () => {
  it('escapes SQL LIKE wildcards safely in buildLikePattern', () => {
    expect(buildLikePattern('')).toBeNull()
    expect(buildLikePattern('   ')).toBeNull()
    expect(buildLikePattern('kopi_100%\\susu')).toBe('%kopi\\_100\\%\\\\susu%')
  })

  it('formats business date keys using Asia/Jakarta timezone', () => {
    expect(formatBusinessDateKey(new Date('2026-12-23T18:30:00.000Z'))).toBe('2026-12-24')
  })

  it('normalizes query parameters and avatar initials', () => {
    expect(cleanParams({ q: '', status: undefined, limit: 20, tag: 'vip' })).toEqual({
      limit: 20,
      tag: 'vip'
    })
    expect(getInitials('Fa Ainama Caldera')).toBe('FA')
    expect(getInitials('Budi')).toBe('BU')
    expect(getInitials('')).toBe('ND')
    expect(formatBusinessType('coffee_shop')).toBe('Kedai Kopi')
  })
})
