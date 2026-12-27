import { describe, expect, it } from 'vitest'
import {
  buildNamedCode,
  buildNameSlug,
  generateRandomPromoCode,
  getProductCodePrefix,
  resolveUniqueNamedCode,
  resolveUniquePromoCode
} from '@/shared/code-generator'

describe('code-generator', () => {
  it('membuat kode kapital otomatis dari nama barang & karyawan', () => {
    expect(buildNamedCode(getProductCodePrefix('raw_material'), 'Kurma', 1)).toBe('BHN-01-KURMA')
    expect(buildNamedCode(getProductCodePrefix('finished_good'), 'Kopi Susu', 1)).toBe(
      'MNU-01-KOPI-SUSU'
    )
    expect(buildNamedCode('kry', 'Rina Wijaya', 2)).toBe('KRY-02-RINA-WIJAYA')
    expect(buildNamedCode('BHN', '   ', 1)).toBe('')
  })

  it('menormalkan tanda baca & panjang slug', () => {
    expect(buildNameSlug('Café Latté #1!')).toBe('CAFE-LATTE-1')
    expect(buildNameSlug('Sangat Panjang Sekali Namanya', 12)).toBe('SANGAT-PANJA')
  })

  it('menghasilkan kode promo acak huruf kapital dan angka', () => {
    for (let i = 0; i < 20; i += 1) {
      const code = generateRandomPromoCode()
      expect(code).toMatch(/^[A-Z0-9]{8}$/)
      expect(code).toMatch(/[A-Z]/)
      expect(code).toMatch(/[0-9]/)
    }
  })

  it('menaikkan nomor urut saat kode bernama sudah terpakai', async () => {
    const taken = new Set(['BHN-01-KURMA', 'BHN-02-KURMA'])
    const code = await resolveUniqueNamedCode('BHN', 'Kurma', async (c) => taken.has(c))
    expect(code).toBe('BHN-03-KURMA')
  })

  it('mengulang generasi kode promo jika bentrok', async () => {
    let calls = 0
    const code = await resolveUniquePromoCode(async () => {
      calls += 1
      return calls === 1
    })
    expect(calls).toBe(2)
    expect(code).toMatch(/^[A-Z0-9]{8}$/)
  })
})
