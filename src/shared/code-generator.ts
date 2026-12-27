const PROMO_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
const PROMO_DIGITS = '23456789'
const PROMO_ALPHABET = `${PROMO_LETTERS}${PROMO_DIGITS}`

function trimEdgeDashes(value: string): string {
  let start = 0
  let end = value.length
  while (start < end && value[start] === '-') start += 1
  while (end > start && value[end - 1] === '-') end -= 1
  return value.slice(start, end)
}

export function buildNameSlug(name: string, maxLength = 12): string {
  const normalized = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
  const cleaned = trimEdgeDashes(normalized)
  if (!cleaned) return ''
  return trimEdgeDashes(cleaned.slice(0, maxLength))
}

export function getProductCodePrefix(itemType: 'finished_good' | 'raw_material'): string {
  return itemType === 'raw_material' ? 'BHN' : 'MNU'
}

export function buildNamedCode(prefix: string, name: string, sequence = 1): string {
  const slug = buildNameSlug(name)
  if (!slug) return ''
  const seq = String(Math.max(1, sequence)).padStart(2, '0')
  return `${prefix.trim().toUpperCase()}-${seq}-${slug}`
}

function randomIndex(max: number): number {
  const bytes = new Uint32Array(1)
  crypto.getRandomValues(bytes)
  return (bytes[0] ?? 0) % max
}

export function generateRandomPromoCode(length = 8): string {
  const size = Math.max(4, length)
  const chars = Array.from(
    { length: size },
    () => PROMO_ALPHABET[randomIndex(PROMO_ALPHABET.length)] ?? 'A'
  )
  const joined = chars.join('')
  if (!/[A-Z]/.test(joined)) {
    chars[0] = PROMO_LETTERS[randomIndex(PROMO_LETTERS.length)] ?? 'A'
  }
  if (!/[0-9]/.test(joined)) {
    chars[size - 1] = PROMO_DIGITS[randomIndex(PROMO_DIGITS.length)] ?? '2'
  }
  return chars.join('')
}

export async function resolveUniqueNamedCode(
  prefix: string,
  name: string,
  isTaken: (candidate: string) => Promise<boolean>
): Promise<string | null> {
  const slug = buildNameSlug(name)
  if (!slug) return null
  const normalizedPrefix = prefix.trim().toUpperCase()
  for (let seq = 1; seq <= 99; seq += 1) {
    const candidate = `${normalizedPrefix}-${String(seq).padStart(2, '0')}-${slug}`
    if (!(await isTaken(candidate))) return candidate
  }
  return `${normalizedPrefix}-${generateRandomPromoCode(4)}-${slug}`.slice(0, 32)
}

export async function resolveUniquePromoCode(
  isTaken: (candidate: string) => Promise<boolean>
): Promise<string> {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const candidate = generateRandomPromoCode(8)
    if (!(await isTaken(candidate))) return candidate
  }
  return generateRandomPromoCode(10)
}
