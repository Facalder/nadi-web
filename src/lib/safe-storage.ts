const STORAGE_PREFIX = 'nadi:'

function resolveStorage(kind: 'local' | 'session'): Storage | null {
  if (typeof window === 'undefined') {
    return null
  }
  try {
    return kind === 'local' ? window.localStorage : window.sessionStorage
  } catch {
    return null
  }
}

export const safeStorage = {
  get(key: string, kind: 'local' | 'session' = 'local'): string | null {
    const store = resolveStorage(kind)
    if (!store) {
      return null
    }
    try {
      return store.getItem(`${STORAGE_PREFIX}${key}`)
    } catch {
      return null
    }
  },
  set(key: string, value: string, kind: 'local' | 'session' = 'local'): boolean {
    const store = resolveStorage(kind)
    if (!store) {
      return false
    }
    try {
      store.setItem(`${STORAGE_PREFIX}${key}`, value)
      return true
    } catch {
      return false
    }
  },
  remove(key: string, kind: 'local' | 'session' = 'local'): void {
    const store = resolveStorage(kind)
    if (!store) {
      return
    }
    try {
      store.removeItem(`${STORAGE_PREFIX}${key}`)
    } catch {
      return
    }
  },
  removeByPrefix(prefix: string, kind: 'local' | 'session' = 'local'): void {
    const store = resolveStorage(kind)
    if (!store) {
      return
    }
    const fullPrefix = `${STORAGE_PREFIX}${prefix}`
    try {
      const toRemove: string[] = []
      for (let i = 0; i < store.length; i += 1) {
        const key = store.key(i)
        if (key && key.startsWith(fullPrefix)) {
          toRemove.push(key)
        }
      }
      for (const key of toRemove) {
        store.removeItem(key)
      }
    } catch {
      return
    }
  }
}
