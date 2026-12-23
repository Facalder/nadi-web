export function getFirstFieldError(errors: readonly unknown[], show: boolean): string | undefined {
  if (!show || errors.length === 0) {
    return undefined
  }
  const first = errors[0]
  if (typeof first === 'string') {
    return first
  }
  if (
    first &&
    typeof first === 'object' &&
    'message' in first &&
    typeof first.message === 'string'
  ) {
    return first.message
  }
  return undefined
}

export function focusFirstInvalidField(
  entries: ReadonlyArray<{ id: string; errors: readonly unknown[] }>
): void {
  for (const entry of entries) {
    if (entry.errors.length > 0) {
      document.getElementById(entry.id)?.focus()
      return
    }
  }
}
