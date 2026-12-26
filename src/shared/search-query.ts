import { z } from 'zod'

export const MAX_SEARCH_QUERY_LENGTH = 80
export const MAX_SEARCH_TOKENS = 5

export const globalSearchQuerySchema = z.object({
  q: z.string().trim().min(2).max(MAX_SEARCH_QUERY_LENGTH),
  limit: z.coerce.number().int().min(1).max(10).default(5)
})

export type SearchIntent = 'transaction' | 'customer' | 'product' | 'general'

export type HighlightSegment = {
  text: string
  match: boolean
}

export const SEARCH_SYNONYM_MAP: Readonly<Record<string, readonly string[]>> = {
  kas: ['uang', 'keluar', 'masuk', 'biaya', 'pengeluaran'],
  po: ['belanja', 'stok', 'pemasok', 'restock'],
  diskon: ['promo', 'potongan', 'voucher'],
  karyawan: ['tim', 'staf', 'pegawai', 'jabatan'],
  omzet: ['transaksi', 'penjualan', 'struk', 'kasir'],
  struk: ['transaksi', 'antrean', 'nota', 'kasir'],
  dapur: ['antrean', 'kds', 'masak'],
  toko: ['panel', 'platform', 'pengaturan']
}

export function sanitizeSearchText(raw: string | undefined | null): string {
  if (!raw) return ''
  let cleaned = ''
  for (const ch of raw) {
    const code = ch.charCodeAt(0)
    if (code >= 32 && code !== 127) {
      cleaned += ch
    }
  }
  return cleaned.replace(/\s+/g, ' ').trim().slice(0, MAX_SEARCH_QUERY_LENGTH)
}

export function tokenizeSearchQuery(raw: string | undefined | null): string[] {
  const clean = sanitizeSearchText(raw).toLowerCase()
  if (!clean) return []
  const unique = new Set<string>()
  for (const part of clean.split(' ')) {
    const trimmed = part.trim()
    if (trimmed.length > 0) {
      unique.add(trimmed)
      if (unique.size >= MAX_SEARCH_TOKENS) break
    }
  }
  return Array.from(unique)
}

export function escapeSqlLike(value: string): string {
  return value.replaceAll('\\', '\\\\').replaceAll('%', '\\%').replaceAll('_', '\\_')
}

export function buildTokenLikePatterns(raw: string | undefined | null): string[] {
  return tokenizeSearchQuery(raw).map((token) => `%${escapeSqlLike(token)}%`)
}

export function normalizePhoneSearchFragment(raw: string | undefined | null): string | null {
  const clean = sanitizeSearchText(raw)
  if (!clean || !/^[+\d\s()-]{4,}$/.test(clean)) return null
  const digits = clean.replace(/\D/g, '')
  if (digits.length < 4) return null
  if (digits.startsWith('08')) return `62${digits.slice(1)}`
  if (digits.startsWith('62')) return digits
  return digits
}

export function detectSearchIntent(raw: string | undefined | null): SearchIntent {
  const clean = sanitizeSearchText(raw).toLowerCase()
  if (!clean) return 'general'
  if (/^#?\d{1,5}$/.test(clean) || /^(str|inv|po)-/i.test(clean)) return 'transaction'
  if (/^(?:\+?62|08)[\d\s-]{4,}$/.test(clean) || /^plg-/i.test(clean)) return 'customer'
  if (/^[a-z]{2,5}-\d+/i.test(clean)) return 'product'
  return 'general'
}

export function scoreFieldMatch(
  query: string,
  tokens: readonly string[],
  primary: string,
  secondary?: string | null
): number {
  const q = sanitizeSearchText(query).toLowerCase()
  const p = primary.toLowerCase()
  const s = (secondary ?? '').toLowerCase()
  if (!q) return 0
  if (p === q || s === q) return 100
  if (p.startsWith(q)) return 80
  if (s.startsWith(q)) return 70
  if (p.includes(` ${q}`) || s.includes(` ${q}`)) return 55
  if (p.includes(q)) return 45
  if (tokens.length > 0 && tokens.every((t) => p.includes(t) || s.includes(t))) return 35
  return 15
}

function isWithinEditDistanceOne(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  let j = 0
  let edits = 0
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i += 1
      j += 1
    } else {
      edits += 1
      if (edits > 1) return false
      if (a.length > b.length) i += 1
      else if (b.length > a.length) j += 1
      else {
        i += 1
        j += 1
      }
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1
}

export function expandQuerySynonyms(tokens: readonly string[]): string[] {
  const expanded = new Set<string>(tokens)
  for (const token of tokens) {
    const synonyms = SEARCH_SYNONYM_MAP[token]
    if (synonyms) {
      for (const word of synonyms) expanded.add(word)
    }
  }
  return Array.from(expanded)
}

export function matchesSmartLocalText(haystack: string, rawQuery: string): boolean {
  const tokens = tokenizeSearchQuery(rawQuery)
  if (tokens.length === 0) return true
  const lower = haystack.toLowerCase()
  const words = lower.split(/[^a-z0-9]+/).filter(Boolean)
  return tokens.every((token) => {
    if (lower.includes(token)) return true
    const synonyms = SEARCH_SYNONYM_MAP[token]
    if (synonyms?.some((syn) => lower.includes(syn))) return true
    if (token.length >= 5) {
      return words.some((word) => word.length >= 4 && isWithinEditDistanceOne(word, token))
    }
    return false
  })
}

export function splitHighlightSegments(text: string, rawQuery: string): HighlightSegment[] {
  const tokens = tokenizeSearchQuery(rawQuery)
  if (tokens.length === 0 || text.length === 0) {
    return [{ text, match: false }]
  }
  const escaped = tokens
    .slice()
    .sort((a, b) => b.length - a.length)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  const regex = new RegExp(`(${escaped.join('|')})`, 'gi')
  const parts = text.split(regex)
  const lowerTokens = new Set(tokens)
  return parts
    .filter((part) => part.length > 0)
    .map((part) => ({
      text: part,
      match: lowerTokens.has(part.toLowerCase())
    }))
}
