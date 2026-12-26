import { describe, expect, it } from 'vitest'
import {
  aggregatePrepItems,
  extractKitchenCategories,
  filterOrdersByCategory
} from '@/features/kitchen/hooks/kitchen-helpers'
import type { KitchenOrderItem } from '@/features/kitchen/types'
import {
  customerFormSchema,
  customerUpdateFormSchema,
  quickCustomerFormSchema
} from '@/shared/catalog-schemas'
import {
  formatPhoneInput,
  formatQueueNumber,
  formatRelativeVisitId,
  isValidPhoneNumber,
  maskPhoneLast4,
  normalizePhoneNumber
} from '@/shared/phone'
import {
  hasBackofficeAccess,
  isOperationalSubpath,
  resolveDefaultDashboardSubpath
} from '@/shared/routes'

describe('phone normalization & customer disambiguation helpers', () => {
  it('formats Indonesian phone numbers automatically while typing', () => {
    expect(formatPhoneInput('')).toBe('')
    expect(formatPhoneInput('+')).toBe('+')
    expect(formatPhoneInput('081234567890')).toBe('0812-3456-7890')
    expect(formatPhoneInput('08123')).toBe('0812-3')
    expect(formatPhoneInput('+6281234567890')).toBe('+62 812-3456-7890')
    expect(formatPhoneInput('6281234567890')).toBe('62 812-3456-7890')
    expect(formatPhoneInput('0215551234')).toBe('021-5551-234')
    expect(formatPhoneInput('+62215551234')).toBe('+62 21-5551-234')
    expect(formatPhoneInput('0274551234')).toBe('0274-5512-34')
    expect(formatPhoneInput('abc0812x3456')).toBe('0812-3456')
    expect(normalizePhoneNumber(formatPhoneInput('+6281234567890'))).toBe('081234567890')
  })

  it('normalizes Indonesian phone formats into a single canonical format', () => {
    expect(normalizePhoneNumber('+62 812-3456-7890')).toBe('081234567890')
    expect(normalizePhoneNumber('6281234567890')).toBe('081234567890')
    expect(normalizePhoneNumber('0812 3456 7890')).toBe('081234567890')
    expect(normalizePhoneNumber('   ')).toBeNull()
    expect(isValidPhoneNumber('081234567890')).toBe(true)
    expect(isValidPhoneNumber('1234')).toBe(false)
    expect(maskPhoneLast4('+62 812-3456-7890')).toBe('••••7890')
    expect(maskPhoneLast4(null)).toBeNull()
  })

  it('formats queue numbers and relative visits cleanly', () => {
    expect(formatQueueNumber(1)).toBe('#001')
    expect(formatQueueNumber(42)).toBe('#042')
    expect(formatQueueNumber(null, 'STR-20261225-ABCD')).toBe('#ABCD')
    const now = Date.parse('2026-12-25T10:00:00.000Z')
    expect(formatRelativeVisitId('2026-12-25T08:00:00.000Z', now)).toBe('Hari ini')
    expect(formatRelativeVisitId('2026-12-24T08:00:00.000Z', now)).toBe('Kemarin')
    expect(formatRelativeVisitId('2026-12-21T08:00:00.000Z', now)).toBe('4 hari lalu')
    expect(formatRelativeVisitId(null, now)).toBe('Belum pernah transaksi')
  })

  it('requires phone for new customers while keeping legacy update optional', () => {
    expect(
      customerFormSchema.safeParse({
        fullName: 'Pelanggan Baru',
        phone: '',
        email: '',
        address: '',
        segmentTag: 'new'
      }).success
    ).toBe(false)
    expect(
      customerFormSchema.safeParse({
        fullName: 'Pelanggan Baru',
        phone: '+62 812-3456-7890',
        email: '',
        address: '',
        segmentTag: 'new'
      }).success
    ).toBe(true)
    expect(
      customerUpdateFormSchema.safeParse({
        fullName: 'Pelanggan Lama',
        phone: '',
        email: '',
        address: '',
        segmentTag: 'regular'
      }).success
    ).toBe(true)
    expect(
      quickCustomerFormSchema.safeParse({ fullName: 'Budi', phone: '08123456789' }).success
    ).toBe(true)
  })
})

describe('smart operational landing & kitchen station filters', () => {
  it('routes operational-only staff straight to POS or Kitchen and managers to overview', () => {
    expect(resolveDefaultDashboardSubpath(['workspace:read', 'pos:transact', 'pos:shift'])).toBe(
      '/kasir'
    )
    expect(resolveDefaultDashboardSubpath(['workspace:read', 'pos:kitchen'])).toBe('/dapur')
    expect(
      resolveDefaultDashboardSubpath(['workspace:read', 'pos:transact', 'forecast:read'])
    ).toBe('')
    expect(hasBackofficeAccess(['workspace:read', 'pos:transact'])).toBe(false)
    expect(hasBackofficeAccess(['workspace:read', 'products:manage'])).toBe(true)
    expect(isOperationalSubpath('/kasir')).toBe(true)
    expect(isOperationalSubpath('/dapur')).toBe(true)
    expect(isOperationalSubpath('/pos')).toBe(true)
    expect(isOperationalSubpath('/kitchen')).toBe(true)
    expect(isOperationalSubpath('/produk')).toBe(false)
  })

  it('filters kitchen orders by station category', () => {
    const order: KitchenOrderItem = {
      id: 'tx-1',
      receiptNo: 'STR-1',
      queueNumber: 1,
      customerName: 'Tamu',
      orderType: 'dine_in',
      tableLabel: '3',
      fulfillmentStatus: 'queued',
      status: 'completed',
      voidReason: null,
      voidedAt: null,
      notes: null,
      transactedAt: '2026-12-25T05:00:00.000Z',
      items: [
        {
          id: 'l1',
          productId: 'p1',
          productNameSnapshot: 'Es Kopi',
          productCategory: 'Minuman',
          options: [],
          note: null,
          qty: 1
        },
        {
          id: 'l2',
          productId: 'p2',
          productNameSnapshot: 'Nasi Goreng',
          productCategory: 'Makanan',
          options: [],
          note: null,
          qty: 2
        }
      ]
    }
    expect(extractKitchenCategories([order], [])).toEqual(['Makanan', 'Minuman'])
    const drinksOnly = filterOrdersByCategory([order], 'Minuman')
    expect(drinksOnly).toHaveLength(1)
    expect(
      drinksOnly[0]?.items.map((line) => [line.productNameSnapshot, Boolean(line.isOtherStation)])
    ).toEqual([
      ['Es Kopi', false],
      ['Nasi Goreng', true]
    ])
    expect(aggregatePrepItems(drinksOnly).map((item) => item.name)).toEqual(['Es Kopi'])
    expect(filterOrdersByCategory([order], 'Camilan')).toEqual([])
  })
})
