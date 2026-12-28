import 'server-only'
import type { ProductUnit } from '@/shared/enums'

export type UnitConversionResult = { ok: true; qty: number } | { ok: false; reason: string }

const DRY_PATTERN = /\b(bubuk|tepung|serbuk|kering|biji)\b/
const PIECE_PATTERN =
  /\b(telur|cup|gelas|sedotan|botol|kemasan|bungkus|kotak|roti|tutup|lid|sachet|lembar|kantong|mangkuk|sendok|tusuk)\b/
const LIQUID_PATTERN =
  /\b(air|susu|sirup|syrup|minyak|kecap|saus|santan|kuah|kaldu|cuka|espresso|creamer cair|sari)\b/

export function inferIngredientUnit(name: string): ProductUnit {
  const lower = name.toLowerCase()
  if (DRY_PATTERN.test(lower)) return 'gram'
  if (PIECE_PATTERN.test(lower)) return 'pcs'
  return LIQUID_PATTERN.test(lower) ? 'ml' : 'gram'
}

export function convertRecipeUnit(
  qty: number,
  fromUnit: ProductUnit,
  targetUnit: ProductUnit
): UnitConversionResult {
  if (!Number.isFinite(qty) || qty <= 0) {
    return { ok: false, reason: 'Takaran harus lebih dari 0' }
  }
  if (fromUnit === targetUnit) {
    if (!Number.isInteger(qty) || qty < 1) {
      return {
        ok: false,
        reason: `Takaran ${qty} ${fromUnit} bukan bilangan bulat yang bisa disimpan`
      }
    }
    return { ok: true, qty }
  }
  if (fromUnit === 'kg' && targetUnit === 'gram') {
    const converted = Math.round(qty * 1000)
    if (Math.abs(qty * 1000 - converted) > 1e-6 || converted < 1) {
      return { ok: false, reason: `Takaran ${qty} kg tidak bulat dalam gram` }
    }
    return { ok: true, qty: converted }
  }
  if (fromUnit === 'gram' && targetUnit === 'kg') {
    const converted = qty / 1000
    if (!Number.isInteger(converted) || converted < 1) {
      return {
        ok: false,
        reason: `Takaran ${qty} gram tidak bisa disimpan bulat dalam satuan kg; ubah satuan bahan ke gram atau sesuaikan takaran`
      }
    }
    return { ok: true, qty: converted }
  }
  if (fromUnit === 'liter' && targetUnit === 'ml') {
    const converted = Math.round(qty * 1000)
    if (Math.abs(qty * 1000 - converted) > 1e-6 || converted < 1) {
      return { ok: false, reason: `Takaran ${qty} liter tidak bulat dalam ml` }
    }
    return { ok: true, qty: converted }
  }
  if (fromUnit === 'ml' && targetUnit === 'liter') {
    const converted = qty / 1000
    if (!Number.isInteger(converted) || converted < 1) {
      return {
        ok: false,
        reason: `Takaran ${qty} ml tidak bisa disimpan bulat dalam satuan liter; ubah satuan bahan ke ml atau sesuaikan takaran`
      }
    }
    return { ok: true, qty: converted }
  }
  return {
    ok: false,
    reason: `Satuan ${fromUnit} tidak sejenis dengan satuan bahan tersimpan (${targetUnit})`
  }
}

export function normalizeCatalogName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export type ProductMatchCandidate = {
  id: string
  name: string
  itemType: 'finished_good' | 'raw_material'
}

export type CatalogMatchResult<T extends ProductMatchCandidate> =
  | { kind: 'exact'; product: T }
  | { kind: 'ambiguous'; candidates: T[] }
  | { kind: 'none' }

export function matchCatalogProduct<T extends ProductMatchCandidate>(
  rawName: string,
  catalog: readonly T[],
  preferredType?: 'finished_good' | 'raw_material'
): CatalogMatchResult<T> {
  const pool = preferredType ? catalog.filter((item) => item.itemType === preferredType) : catalog
  const lower = rawName.trim().toLowerCase()
  const exact = pool.find((item) => item.name.trim().toLowerCase() === lower)
  if (exact) return { kind: 'exact', product: exact }

  const norm = normalizeCatalogName(rawName)
  if (!norm) return { kind: 'none' }
  const normMatches = pool.filter((item) => normalizeCatalogName(item.name) === norm)
  if (normMatches.length === 1) return { kind: 'exact', product: normMatches[0]! }
  if (normMatches.length > 1) return { kind: 'ambiguous', candidates: normMatches.slice(0, 5) }

  const tokens = norm.split(' ').filter((token) => token.length >= 2)
  const similar = pool.filter((item) => {
    const itemNorm = normalizeCatalogName(item.name)
    if (itemNorm.includes(norm) || norm.includes(itemNorm)) return true
    if (tokens.length === 0) return false
    const itemTokens = new Set(itemNorm.split(' '))
    return tokens.every((token) => itemTokens.has(token))
  })
  if (similar.length > 0) return { kind: 'ambiguous', candidates: similar.slice(0, 5) }
  return { kind: 'none' }
}

export function makeUniqueSku(prefix: string, name: string, taken: Set<string>): string {
  const base = `${prefix}-${name}`
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 28)
  let sku = base || `${prefix}-ITEM`
  for (let suffix = 2; taken.has(sku); suffix += 1) sku = `${base}-${suffix}`
  taken.add(sku)
  return sku
}
