import { describe, expect, it } from 'vitest'
import { resolveGuardRedirect } from '@/features/auth/components/auth-guard'
import type { AuthMeDto } from '@/features/auth/types'
import { shouldSkipOnboarding } from '@/features/onboarding/hooks/onboarding-draft-helpers'
import { ROUTES } from '@/shared/routes'

function buildMe(user: Partial<AuthMeDto['user']> = {}): AuthMeDto {
  return {
    user: {
      id: 'user-1',
      name: 'Pemilik',
      email: 'pemilik@example.test',
      emailVerified: true,
      role: 'user',
      mustChangePassword: false,
      provisionedBy: null,
      ...user
    },
    session: { id: 'session-1', activeWorkspaceId: null, expiresAt: '2027-01-01T00:00:00.000Z' },
    activeWorkspace: null,
    workspaces: []
  }
}

function resolve(me: AuthMeDto | undefined, overrides: { isProvisioned?: boolean } = {}) {
  return resolveGuardRedirect({
    mode: 'require-onboarding',
    isUnauthorized: !me,
    me,
    hasWorkspace: false,
    isProvisionedWithoutWorkspace: overrides.isProvisioned ?? false
  })
}

describe('Akses halaman /onboarding', () => {
  it('mengalihkan tamu tanpa sesi ke halaman masuk', () => {
    expect(resolve(undefined)).toBe(ROUTES.LOGIN)
  })

  it('mengizinkan pemilik terverifikasi yang belum punya toko', () => {
    expect(resolve(buildMe())).toBeNull()
  })

  it('menolak super admin dan karyawan yang belum terhubung ke toko', () => {
    expect(resolve(buildMe({ role: 'super_admin' }))).toBe(ROUTES.DASHBOARD)
    expect(
      resolve(buildMe({ emailVerified: false, provisionedBy: 'owner-1' }), { isProvisioned: true })
    ).toBe(ROUTES.DASHBOARD)
  })

  it('mendahulukan penggantian kata sandi sementara', () => {
    expect(resolve(buildMe({ mustChangePassword: true }))).toBe(ROUTES.CHANGE_PASSWORD)
  })

  it('melewati wizard bila sudah punya toko, kecuali penyiapan toko baru belum selesai', () => {
    expect(shouldSkipOnboarding(0, null)).toBe(false)
    expect(shouldSkipOnboarding(1, null)).toBe(true)
    expect(shouldSkipOnboarding(1, 'workspace-1')).toBe(false)
  })
})
