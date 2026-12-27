import { beforeEach, describe, expect, it } from 'vitest'
import { clearAllUserDrafts, readDraftJson, removeDraft, writeDraftJson } from '@/lib/draft-storage'

function installMemoryWindowStorage() {
  const store = new Map<string, string>()
  const storage: Storage = {
    get length() {
      return store.size
    },
    clear() {
      store.clear()
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null
    },
    removeItem(key: string) {
      store.delete(key)
    },
    setItem(key: string, value: string) {
      store.set(key, value)
    }
  }
  Object.defineProperty(globalThis, 'window', {
    value: { localStorage: storage, sessionStorage: storage },
    configurable: true,
    writable: true
  })
}

describe('draft-storage', () => {
  beforeEach(() => {
    installMemoryWindowStorage()
  })

  it('menyimpan dan memulihkan draf JSON sambil membuang field sensitif', () => {
    const ok = writeDraftJson('form-draft:/dasbor/pemilik/produk/pemasok:Tambah Pemasok', {
      name: 'TBK Murah Meriah',
      password: 'rahasia-jangan-disimpan',
      otpCode: '123456',
      nested: { apiToken: 'tok-1', notes: 'Tepung dan mentega' }
    })
    expect(ok).toBe(true)

    const loaded = readDraftJson<Record<string, unknown>>(
      'form-draft:/dasbor/pemilik/produk/pemasok:Tambah Pemasok',
      {}
    )
    expect(loaded).toEqual({
      name: 'TBK Murah Meriah',
      nested: { notes: 'Tepung dan mentega' }
    })

    removeDraft('form-draft:/dasbor/pemilik/produk/pemasok:Tambah Pemasok')
    expect(
      readDraftJson('form-draft:/dasbor/pemilik/produk/pemasok:Tambah Pemasok', null)
    ).toBeNull()
  })

  it('membersihkan seluruh draf chat dan form saat keluar', () => {
    writeDraftJson('chat:panel:ws-1', { draft: 'Carikan pemasok bahan kue' })
    writeDraftJson('form-draft:/dasbor/pemilik:Tambah', { name: 'Kopi Susu' })
    clearAllUserDrafts()

    expect(readDraftJson('chat:panel:ws-1', null)).toBeNull()
    expect(readDraftJson('form-draft:/dasbor/pemilik:Tambah', null)).toBeNull()
  })
})
