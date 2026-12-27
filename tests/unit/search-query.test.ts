import { describe, expect, it } from 'vitest'
import {
  buildTokenLikePatterns,
  detectSearchIntent,
  escapeSqlLike,
  matchesSmartLocalText,
  normalizePhoneSearchFragment,
  sanitizeSearchText,
  scoreFieldMatch,
  splitHighlightSegments,
  tokenizeSearchQuery
} from '@/shared/search-query'

describe('smart search query utilities', () => {
  it('sanitizes control characters and caps token count safely', () => {
    expect(sanitizeSearchText('  es\u0000  kopi\naren  ')).toBe('es kopiaren')
    expect(tokenizeSearchQuery('satu dua tiga empat lima enam tujuh')).toEqual([
      'satu',
      'dua',
      'tiga',
      'empat',
      'lima'
    ])
  })

  it('escapes SQL LIKE wildcards in every token pattern', () => {
    expect(escapeSqlLike('50%_off\\x')).toBe('50\\%\\_off\\\\x')
    expect(buildTokenLikePatterns('es 50%_kopi')).toEqual(['%es%', '%50\\%\\_kopi%'])
  })

  it('normalizes Indonesian phone fragments and detects search intent', () => {
    expect(normalizePhoneSearchFragment('0812-3456-78')).toBe('62812345678')
    expect(normalizePhoneSearchFragment('+62 812 3456')).toBe('628123456')
    expect(normalizePhoneSearchFragment('kopi')).toBeNull()

    expect(detectSearchIntent('#12')).toBe('transaction')
    expect(detectSearchIntent('STR-20261226-001')).toBe('transaction')
    expect(detectSearchIntent('0812345678')).toBe('customer')
    expect(detectSearchIntent('PLG-0001')).toBe('customer')
    expect(detectSearchIntent('KOP-01')).toBe('product')
    expect(detectSearchIntent('es kopi aren')).toBe('general')
  })

  it('ranks exact and prefix matches above substring matches', () => {
    const tokens = tokenizeSearchQuery('kopi')
    const exact = scoreFieldMatch('kopi', tokens, 'Kopi', null)
    const prefix = scoreFieldMatch('kopi', tokens, 'Kopi Susu', null)
    const middle = scoreFieldMatch('kopi', tokens, 'Es Susu Kopi', null)
    expect(exact).toBeGreaterThan(prefix)
    expect(prefix).toBeGreaterThan(middle)
  })

  it('supports multi-token, F&B synonyms, and 1-edit typo tolerance locally', () => {
    expect(matchesSmartLocalText('Es Susu Kopi Aren', 'es kopi')).toBe(true)
    expect(matchesSmartLocalText('Uang Masuk & Keluar', 'kas')).toBe(true)
    expect(matchesSmartLocalText('Belanja Stok', 'po')).toBe(true)
    expect(matchesSmartLocalText('Pelanggan', 'pelangan')).toBe(true)
    expect(matchesSmartLocalText('Pelanggan', 'xyzabc')).toBe(false)
  })

  it('splits safe highlight segments without HTML markup', () => {
    const segments = splitHighlightSegments('Es Susu Kopi Aren', 'es kopi')
    expect(segments.filter((s) => s.match).map((s) => s.text)).toEqual(['Es', 'Kopi'])
    expect(segments.map((s) => s.text).join('')).toBe('Es Susu Kopi Aren')
  })
})
