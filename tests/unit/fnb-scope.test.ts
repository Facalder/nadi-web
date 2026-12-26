import { describe, expect, it } from 'vitest'
import { createWorkspaceFormSchema, onboardingDraftSchema } from '@/shared/auth-schemas'
import { BUSINESS_TYPES, SERVICE_ORDER_TYPES } from '@/shared/enums'
import { formatBusinessType } from '@/shared/format'
import { STARTER_PRODUCT_TEMPLATES } from '@/shared/starter-templates'

const store = { name: 'Warung Siti', timezone: 'Asia/Jakarta' }

describe('Cakupan khusus makanan dan minuman', () => {
  it('hanya menawarkan jenis usaha F&B, masing-masing dengan contoh menu', () => {
    expect([...BUSINESS_TYPES]).toEqual([
      'coffee_shop',
      'culinary',
      'catering',
      'bakery',
      'beverage_snack',
      'other_fnb'
    ])
    for (const type of BUSINESS_TYPES) {
      const samples = STARTER_PRODUCT_TEMPLATES[type]
      expect(samples.length).toBeGreaterThanOrEqual(3)
      expect(new Set(samples.map((item) => item.sku)).size).toBe(samples.length)
    }
  })

  it('mewajibkan nama jenis usaha untuk "F&B lainnya" saja', () => {
    const other = { ...store, businessType: 'other_fnb' }
    const missing = createWorkspaceFormSchema.safeParse({ ...other, businessTypeLabel: '  ' })
    expect(missing.error?.issues[0]?.path).toEqual(['businessTypeLabel'])
    expect(createWorkspaceFormSchema.safeParse(other).success).toBe(false)
    expect(
      createWorkspaceFormSchema.safeParse({ ...other, businessTypeLabel: 'Kedai Jamu' }).success
    ).toBe(true)
    expect(
      createWorkspaceFormSchema.safeParse({ ...other, businessTypeLabel: 'x'.repeat(41) }).success
    ).toBe(false)
    expect(
      createWorkspaceFormSchema.safeParse({
        ...store,
        businessType: 'bakery',
        businessTypeLabel: ''
      }).success
    ).toBe(true)
  })

  it('menampilkan nama buatan sendiri hanya untuk "F&B lainnya"', () => {
    expect(formatBusinessType('other_fnb', 'Kedai Jamu')).toBe('Kedai Jamu')
    expect(formatBusinessType('other_fnb', null)).toBe('F&B Lainnya')
    expect(formatBusinessType('bakery', 'Kedai Jamu')).toBe('Toko Roti & Kue')
  })

  it('tidak membuang draf pendaftaran lama yang masih memilih ritel', () => {
    const draft = onboardingDraftSchema.safeParse({
      workspaceName: 'Toko Lama',
      businessType: 'retail',
      timezone: 'Asia/Jakarta',
      dataSetup: 'skip',
      excludedStarterSkus: [],
      quickProducts: []
    })
    expect(draft.data?.businessType).toBe('culinary')
  })

  it('tidak lagi menawarkan "Belanja Langsung" untuk pesanan baru', () => {
    expect([...SERVICE_ORDER_TYPES]).toEqual(['dine_in', 'takeaway'])
  })
})
