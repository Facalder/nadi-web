import { describe, expect, it } from 'vitest'
import {
  buildCursorPage,
  decodeTimestampCursor,
  encodeTimestampCursor
} from '@/server/api/module-helpers'
import {
  computeNextScanAt,
  validatePolicyLimits
} from '@/server/modules/governance/governance-mapper'
import { getTrashEntityHandler } from '@/server/modules/trash/trash-registry'
import { TRASH_ENTITY_TYPES } from '@/shared/enums'

describe('Governance mapper & module helpers', () => {
  it('menolak batas delegasi manajer melebihi batas maksimum toko', () => {
    expect(() =>
      validatePolicyLimits({
        maxPoAmountIdr: 2000000,
        maxDiscountPercent: 30,
        managerMaxPoAmountIdr: 3000000,
        managerMaxDiscountPercent: 10
      })
    ).toThrowError()

    expect(() =>
      validatePolicyLimits({
        maxPoAmountIdr: 5000000,
        maxDiscountPercent: 20,
        managerMaxPoAmountIdr: 1000000,
        managerMaxDiscountPercent: 25
      })
    ).toThrowError()
  })

  it('menghitung nextScheduledScanAt secara deterministik', () => {
    const now = new Date('2026-12-22T10:00:00.000Z')
    const existingNext = new Date('2026-12-23T00:00:00.000Z')

    expect(computeNextScanAt(false, 24, existingNext, false, now)).toBeNull()
    expect(computeNextScanAt(true, 24, existingNext, false, now)).toEqual(existingNext)
    expect(computeNextScanAt(true, 6, existingNext, true, now)).toEqual(
      new Date('2026-12-22T16:00:00.000Z')
    )
  })

  it('membangun cursor pagination dengan limit + 1', () => {
    const t1 = new Date('2026-12-22T10:00:00.000Z')
    const t2 = new Date('2026-12-22T09:00:00.000Z')
    const t3 = new Date('2026-12-22T08:00:00.000Z')
    const page = buildCursorPage(
      [
        { id: 'a', ts: t1 },
        { id: 'b', ts: t2 },
        { id: 'c', ts: t3 }
      ],
      2,
      (item) => ({ timestamp: item.ts, id: item.id })
    )
    expect(page.hasMore).toBe(true)
    expect(page.items).toHaveLength(2)
    expect(page.nextCursor).toBe(encodeTimestampCursor(t2, 'b'))
    expect(decodeTimestampCursor(page.nextCursor!)).toEqual({ timestamp: t2, id: 'b' })
  })

  it('menyediakan handler trash untuk seluruh TRASH_ENTITY_TYPES', () => {
    for (const entityType of TRASH_ENTITY_TYPES) {
      expect(getTrashEntityHandler(entityType)).not.toBeNull()
    }
    expect(getTrashEntityHandler('unknown_entity')).toBeNull()
  })
})
