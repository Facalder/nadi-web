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
    { context: params.get('context'), section: params.get('section') },
    permissions
  )
  return { key: location.key, allowed: location.allowed }
}

describe('settings sections', () => {
  it('opens store settings by default and falls back to the account without store access', () => {
    expect(resolve('', owner)).toEqual({ key: 'workspace:profile', allowed: true })
    expect(resolve('', [])).toEqual({ key: 'account:profile', allowed: true })
  })

  it('falls back to the context default for unknown values', () => {
    expect(resolve('context=account&section=tidak-ada', owner).key).toBe('account:profile')
    expect(resolve('context=workspace&section=appearance', owner).key).toBe('workspace:profile')
    expect(resolve('context=lain&section=members', owner).key).toBe('workspace:profile')
  })

  it('reports a known but forbidden section instead of silently redirecting', () => {
    expect(resolve('context=workspace&section=members', cashier)).toEqual({
      key: 'workspace:members',
      allowed: false
    })
    expect(resolve('context=workspace', [])).toEqual({ key: 'workspace:profile', allowed: false })
  })

  it('lists only permitted store sections and every account section', () => {
    expect(listSettingsSections('workspace', cashier).map((item) => item.id)).toEqual([
      'profile',
      'media'
    ])
    expect(listSettingsSections('account', [])).toHaveLength(7)
    expect(listSettingsSections('workspace', owner)).toHaveLength(8)
  })

  it('keeps every settings route pointed at a registered section', () => {
    const hrefs = new Set(SETTINGS_SECTIONS.map(buildSettingsHref))
    const routes = Object.values(ROUTES).filter((route) => route.startsWith('/pengaturan?'))
    expect(new Set(routes)).toEqual(hrefs)
  })
})
