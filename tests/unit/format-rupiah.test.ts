import { describe, expect, it } from 'vitest'
import { formatIdr, formatIdrCompact } from '@/shared/format'

describe('Format rupiah', () => {
  it('writes the symbol without a space and groups thousands with dots', () => {
    expect(formatIdr(0)).toBe('Rp0')
    expect(formatIdr(1245000)).toBe('Rp1.245.000')
    expect(formatIdr(-5000)).toBe('-Rp5.000')
    expect(formatIdr(Number.NaN)).toBe('Rp0')
  })

  it('spells out the unit and uses a decimal comma in the short form', () => {
    const short = (amount: number) => formatIdrCompact(amount).replace('\u00a0', ' ')
    expect(short(500)).toBe('Rp500')
    expect(short(700000)).toBe('Rp700 ribu')
    expect(short(1245000)).toBe('Rp1,2 juta')
    expect(short(-2500000000)).toBe('-Rp2,5 miliar')
  })
})
