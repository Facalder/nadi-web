import { formatDateId } from './format'

export function normalizePhoneNumber(raw: string | null | undefined): string | null {
  if (!raw) return null
  const digits = raw.replace(/\D/g, '')
  if (digits.length === 0) return null
  if (digits.startsWith('62') && digits.length >= 9) {
    return `0${digits.slice(2)}`
  }
  return digits
}

export function isValidPhoneNumber(raw: string | null | undefined): boolean {
  const normalized = normalizePhoneNumber(raw)
  if (!normalized) return false
  return normalized.length >= 8 && normalized.length <= 15
}

export function maskPhoneLast4(phone: string | null | undefined): string | null {
  const normalized = normalizePhoneNumber(phone)
  if (!normalized) return null
  if (normalized.length <= 4) return normalized
  return `••••${normalized.slice(-4)}`
}

export function formatQueueNumber(
  queueNumber: number | null | undefined,
  receiptNo?: string | null
): string {
  if (typeof queueNumber === 'number' && Number.isFinite(queueNumber) && queueNumber > 0) {
    return `#${String(Math.trunc(queueNumber)).padStart(3, '0')}`
  }
  if (receiptNo && receiptNo.length >= 4) {
    return `#${receiptNo.slice(-4)}`
  }
  return '#---'
}

export function formatRelativeVisitId(
  iso: string | null | undefined,
  nowMs: number = Date.now()
): string {
  if (!iso) return 'Belum pernah transaksi'
  const ts = Date.parse(iso)
  if (Number.isNaN(ts)) return 'Belum pernah transaksi'
  const diffDays = Math.floor((nowMs - ts) / 86_400_000)
  if (diffDays <= 0) return 'Hari ini'
  if (diffDays === 1) return 'Kemarin'
  if (diffDays < 7) return `${diffDays} hari lalu`
  if (diffDays < 30) return `${Math.floor(diffDays / 7)} minggu lalu`
  return formatDateId(iso)
}
