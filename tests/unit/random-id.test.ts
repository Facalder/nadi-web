import { afterEach, describe, expect, it, vi } from 'vitest'
import { createRandomUuid } from '@/shared/random-id'

const UUID_V4_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

describe('createRandomUuid', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('menghasilkan UUID v4 valid saat crypto.randomUUID tersedia', () => {
    const id = createRandomUuid()
    expect(id).toMatch(UUID_V4_RE)
  })

  it('fallback ke crypto.getRandomValues saat crypto.randomUUID tidak tersedia pada HTTP non-localhost', () => {
    const originalGetRandomValues = globalThis.crypto.getRandomValues.bind(globalThis.crypto)
    vi.stubGlobal('crypto', {
      getRandomValues: originalGetRandomValues
    })

    const first = createRandomUuid()
    const second = createRandomUuid()
    expect(first).toMatch(UUID_V4_RE)
    expect(second).toMatch(UUID_V4_RE)
    expect(first).not.toBe(second)
  })

  it('tetap menghasilkan UUID v4 valid saat globalThis.crypto tidak tersedia', () => {
    vi.stubGlobal('crypto', undefined)
    const id = createRandomUuid()
    expect(id).toMatch(UUID_V4_RE)
  })
})
