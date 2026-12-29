import { beforeEach, describe, expect, it, vi } from 'vitest'
import { readDraftJson, writeDraftJson } from '@/lib/draft-storage'
import { claimSessionOwner } from '@/lib/session-owner'

function createStorage(): Storage {
  const items = new Map<string, string>()
  return {
    get length() {
      return items.size
    },
    clear: () => items.clear(),
    key: (index) => [...items.keys()][index] ?? null,
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
    removeItem: (key) => void items.delete(key)
  }
}

const DRAFT_KEYS = ['chat:panel:toko', 'form-draft:toko:/produk:baru', 'onboarding_draft']
const readDrafts = () => DRAFT_KEYS.map((key) => readDraftJson<string | null>(key, null))

describe('pemilik sesi di browser', () => {
  beforeEach(() => {
    vi.stubGlobal('window', { localStorage: createStorage() })
    claimSessionOwner(undefined, 'pemilik')
    for (const key of DRAFT_KEYS) writeDraftJson(key, 'rahasia')
  })

  it('mempertahankan draf saat akun yang sama masuk lagi', () => {
    expect(claimSessionOwner(undefined, 'pemilik')).toBe('keep')
    expect(readDrafts()).toEqual(['rahasia', 'rahasia', 'rahasia'])
  })

  it('membuang draf sebelum akun lain memakai browser yang sama', () => {
    expect(claimSessionOwner(undefined, 'kasir')).toBe('keep')
    expect(readDrafts()).toEqual([null, null, null])
  })

  it('memuat ulang tab lama lalu membuang draf walau tab lain sudah berganti akun', () => {
    claimSessionOwner(undefined, 'kasir')
    writeDraftJson(DRAFT_KEYS[0], 'ditulis ulang tab lama')

    expect(claimSessionOwner('pemilik', 'kasir')).toBe('reload')
    expect(claimSessionOwner(undefined, 'kasir')).toBe('keep')
    expect(readDrafts()).toEqual([null, null, null])
  })
})
