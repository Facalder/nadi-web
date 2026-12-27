import { describe, expect, it } from 'vitest'
import { computePosTotals } from '@/shared/pos-totals'

const rates = { taxRateBps: 1000, serviceRateBps: 550 }

describe('computePosTotals', () => {
  it('menghitung layanan dari dasar setelah diskon, lalu pajak dari dasar dan layanan', () => {
    expect(
      computePosTotals({ subtotalIdr: 33333, discountIdr: 3333, orderType: 'dine_in', ...rates })
    ).toEqual({ serviceIdr: 1650, taxIdr: 3165, totalIdr: 34815 })
  })

  it('tidak menagih layanan untuk pesanan bawa pulang', () => {
    expect(
      computePosTotals({ subtotalIdr: 25005, discountIdr: 0, orderType: 'takeaway', ...rates })
    ).toEqual({ serviceIdr: 0, taxIdr: 2501, totalIdr: 27506 })
  })

  it('tidak menghasilkan total minus saat diskon melebihi subtotal', () => {
    expect(
      computePosTotals({ subtotalIdr: 1000, discountIdr: 5000, orderType: 'dine_in', ...rates })
    ).toEqual({ serviceIdr: 0, taxIdr: 0, totalIdr: 0 })
  })
})
