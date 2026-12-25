import { toast } from 'sonner'
import { normalizeOperationalError } from '@/shared/api-error'

export function showApiErrorToast(error: unknown): void {
  const normalized = normalizeOperationalError(error)
  toast.error(
    normalized.message,
    normalized.description ? { description: normalized.description } : undefined
  )
}
