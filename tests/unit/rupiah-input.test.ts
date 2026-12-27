import { describe, expect, it } from 'vitest'
import { caretAfterFormat, formatRupiahDigits, parseRupiahText } from '@/shared/rupiah-input'

describe('isian rupiah', () => {
  it.each([
    ['5000000', 5000000],
    ['Rp 5.000.000', 5000000],
    ['Rp5.000.000,-', 5000000],
    ['007', 7],
    ['0', 0],
    ['-2.500', 2500]
  ])('membaca %s sebagai %d', (text, expected) => {
    expect(parseRupiahText(text)).toBe(expected)
  })

  it.each(['', 'Rp', 'abc', '  '])('menganggap %j sebagai kosong', (text) => {
    expect(parseRupiahText(text)).toBeNull()
  })

  it('membatasi panjang angka agar tetap aman dihitung', () => {
    expect(parseRupiahText('9'.repeat(30))).toBe(999999999999)
  })

  it('menampilkan titik ribuan dan membiarkan kosong tetap kosong', () => {
    expect(formatRupiahDigits(5000000)).toBe('5.000.000')
    expect(formatRupiahDigits(0)).toBe('0')
    expect(formatRupiahDigits(null)).toBe('')
  })

  it.each([
    ['5000', 4, '5.000', 5],
    ['15.000', 1, '15.000', 1],
    ['1.2500', 6, '12.500', 6],
    ['9.1.000', 3, '91.000', 2],
    ['.000', 0, '0', 0],
    ['05', 2, '5', 1]
  ])('menjaga kursor saat %s (posisi %d) menjadi %s', (raw, caret, next, expected) => {
    expect(caretAfterFormat(raw, caret, next)).toBe(expected)
  })
})
