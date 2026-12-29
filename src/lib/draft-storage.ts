import { safeStorage } from './safe-storage'

const SENSITIVE_KEY_PATTERN = /password|secret|token|otp/i
const MAX_DRAFT_BYTES = 32_768

function stripSensitiveFields(value: unknown, depth = 0): unknown {
  if (depth > 6 || value === null || value === undefined) return value
  if (Array.isArray(value)) {
    return value.map((item) => stripSensitiveFields(item, depth + 1))
  }
  if (typeof value === 'object') {
    const clean: Record<string, unknown> = {}
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) continue
      clean[key] = stripSensitiveFields(entry, depth + 1)
    }
    return clean
  }
  return value
}

export function readDraftJson<T>(key: string, fallback: T): T {
  const raw = safeStorage.get(key, 'local')
  if (!raw) return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    safeStorage.remove(key, 'local')
    return fallback
  }
}

export function writeDraftJson(key: string, value: unknown): boolean {
  try {
    const serialized = JSON.stringify(stripSensitiveFields(value))
    if (!serialized || serialized.length > MAX_DRAFT_BYTES) {
      return false
    }
    return safeStorage.set(key, serialized, 'local')
  } catch {
    return false
  }
}

export function removeDraft(key: string): void {
  safeStorage.remove(key, 'local')
}

export function clearAllUserDrafts(): void {
  safeStorage.removeByPrefix('chat:', 'local')
  safeStorage.removeByPrefix('form-draft:', 'local')
  safeStorage.removeByPrefix('onboarding_draft', 'local')
}
