import { describe, expect, it } from 'vitest'
import { normalizeSku, parsePromoDates } from '@/server/modules/catalog/catalog-mappers'
import { STARTER_PRODUCT_TEMPLATES } from '@/server/modules/catalog/catalog-starter-templates'
import { BUSINESS_TYPES } from '@/shared/enums'

describe('Catalog mappers & starter templates', () => {
  it('menormalisasi SKU dan memvalidasi rentang tanggal promo', () => {
    expect(normalizeSku('  kopi-susu  ')).toBe('KOPI-SUSU')
    expect(normalizeSku('   ')).toBeNull()
    expect(normalizeSku(undefined)).toBeUndefined()

    const valid = parsePromoDates('2026-12-22T00:00:00.000Z', '2026-12-30T00:00:00.000Z')
    expect(valid.endsAt.getTime()).toBeGreaterThan(valid.startsAt.getTime())

    expect(() =>
      parsePromoDates('2026-12-30T00:00:00.000Z', '2026-12-22T00:00:00.000Z')
    ).toThrowError()
  })

  it('menyediakan starter template menu untuk seluruh BUSINESS_TYPES', () => {
    for (const businessType of BUSINESS_TYPES) {
      expect(STARTER_PRODUCT_TEMPLATES[businessType].length).toBeGreaterThanOrEqual(3)
    }
  })
})
