import { describe, expect, it } from 'vitest'
import {
  buildSettingsHref,
  listSettingsSections,
  resolveSettingsLocation,
  SETTINGS_SECTIONS
} from '@/features/settings/components/settings-sections'
import { SYSTEM_ROLE_DEFINITIONS, type Permission } from '@/shared/permissions'
import { ROUTES } from '@/shared/routes'

function permissionsOf(systemKey: string): readonly Permission[] {
  return SYSTEM_ROLE_DEFINITIONS.find((role) => role.systemKey === systemKey)!.permissions
}

const owner = permissionsOf('owner')
const cashier = permissionsOf('cashier')

function resolve(query: string, permissions: readonly Permission[]) {
  const params = new URLSearchParams(query)
  const location = resolveSettingsLocation(
    {
      context: params.get('konteks') ?? params.get('context'),
      section: params.get('bagian') ?? params.get('section')
    },
    permissions
  )
  return { key: location.key, allowed: location.allowed }
}

describe('settings sections', () => {
  it('opens store settings by default and falls back to the account without store access', () => {
    expect(resolve('', owner)).toEqual({ key: 'toko:profil', allowed: true })
    expect(resolve('', [])).toEqual({ key: 'akun:profil', allowed: true })
  })

  it('supports legacy English query params and falls back cleanly for unknown values', () => {
    expect(resolve('context=account&section=appearance', owner).key).toBe('akun:tampilan')
    expect(resolve('konteks=akun&bagian=tidak-ada', owner).key).toBe('akun:profil')
    expect(resolve('konteks=toko&bagian=tampilan', owner).key).toBe('toko:profil')
    expect(resolve('konteks=lain&bagian=karyawan', owner).key).toBe('toko:profil')
  })

  it('reports a known but forbidden section instead of silently redirecting', () => {
    expect(resolve('konteks=toko&bagian=karyawan', cashier)).toEqual({
      key: 'toko:karyawan',
      allowed: false
    })
    expect(resolve('konteks=toko', [])).toEqual({ key: 'toko:profil', allowed: false })
  })

  it('lists only permitted store sections and every account section', () => {
    expect(listSettingsSections('toko', cashier).map((item) => item.id)).toEqual([
      'profil',
      'media'
    ])
    expect(listSettingsSections('akun', [])).toHaveLength(7)
    expect(listSettingsSections('toko', owner)).toHaveLength(8)
  })

  it('keeps every settings route pointed at a registered section', () => {
    const hrefs = new Set(SETTINGS_SECTIONS.map((section) => buildSettingsHref(section, 'pemilik')))
    const roleRoutes = Object.values(ROUTES).filter((route) => route.startsWith('/dasbor/pemilik'))
    expect(roleRoutes).toEqual(['/dasbor/pemilik'])
    expect(hrefs.size).toBe(SETTINGS_SECTIONS.length)
    for (const href of hrefs) {
      expect(href.startsWith('/dasbor/pemilik/pengaturan?')).toBe(true)
    }
  })
})
