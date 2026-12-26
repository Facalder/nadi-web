import { describe, expect, it } from 'vitest'
import { resolveGuardError } from '@/features/auth/components/auth-guard'

describe('Pengecekan sesi berkala', () => {
  it('mengeluarkan perangkat yang sesinya sudah dicabut', () => {
    expect(resolveGuardError({ isError: true, status: 401, hasData: true })).toBe('unauthorized')
  })

  it('tetap memblokir akun yang diblokir', () => {
    expect(
      resolveGuardError({ isError: true, status: 403, code: 'USER_BANNED', hasData: true })
    ).toBe('banned')
  })

  it('membiarkan layar tetap terbuka saat pengecekan gagal sesaat', () => {
    for (const status of [0, 429, 500]) {
      expect(resolveGuardError({ isError: true, status, hasData: true })).toBeNull()
    }
  })

  it('menampilkan galat bila data akun belum pernah termuat', () => {
    expect(resolveGuardError({ isError: true, status: 500, hasData: false })).toBe('recoverable')
    expect(resolveGuardError({ isError: false, hasData: false })).toBeNull()
  })
})
