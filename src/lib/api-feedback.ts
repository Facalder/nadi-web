import { toast } from 'sonner'
import { normalizeOperationalError } from '@/shared/api-error'

export function showApiErrorToast(error: unknown): void {
  const normalized = normalizeOperationalError(error)
  const description = normalized.requestId ? `Kode referensi: ${normalized.requestId}` : undefined
  toast.error(normalized.message, description ? { description } : undefined)
}
