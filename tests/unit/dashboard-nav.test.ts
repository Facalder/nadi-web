import { readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ADMIN_NAV_GROUPS, ADMIN_PINNED_NAV_GROUP } from '@/components/layout/admin-nav'
import {
  canOpenDashboardPage,
  DASHBOARD_NAV_GROUPS,
  PINNED_NAV_GROUP,
  resolveNavItemHref,
  resolveWorkspaceLanding
} from '@/components/layout/dashboard-nav'
import { resolveBreadcrumbTrail, resolvePageMeta } from '@/components/layout/dashboard-page-meta'
import { SYSTEM_ROLE_DEFINITIONS } from '@/shared/permissions'

const items = [
  ...DASHBOARD_NAV_GROUPS,
  ...ADMIN_NAV_GROUPS,
  ADMIN_PINNED_NAV_GROUP,
  PINNED_NAV_GROUP
].flatMap((group) => group.items)

describe('dashboard navigation', () => {
  it('lists every dashboard page in the sidebar exactly once', () => {
    const pages = readdirSync('src/app/(dasbor)/dasbor', { recursive: true })
      .map(String)
      .filter((file) => file.endsWith('page.tsx') && file !== 'page.tsx' && !file.includes('[...'))
      .map((file) => {
        if (file === 'admin/page.tsx') return '/dasbor/admin'
        if (file.startsWith('admin/')) {
          return `/dasbor/${file.replace(/\/?page\.tsx$/, '')}`
        }
        const stripped = file.replace(/^\[peran\]/, '').replace(/\/?page\.tsx$/, '')
        return stripped === '' ? '' : `/${stripped.replace(/^\//, '')}`
      })
    expect(items.map((item) => item.href).sort()).toEqual(pages.sort())
  })

  it('names every page the same in the sidebar, guide, and breadcrumb', () => {
    for (const item of items) {
      const resolved = resolveNavItemHref(item, 'pemilik')!
      expect(resolvePageMeta(resolved).title).toBe(item.label)
      expect(resolveBreadcrumbTrail(resolved, 'pemilik').at(-1)?.label).toBe(item.label)
    }
  })

  it('blocks pages that the role cannot reach from the sidebar, even by URL', () => {
    const cashier = SYSTEM_ROLE_DEFINITIONS.find((role) => role.systemKey === 'cashier')!
    for (const subpath of ['/keuangan', '/perkiraan', '/persetujuan', '/produk/pemasok']) {
      expect(canOpenDashboardPage(subpath, cashier.permissions)).toBe(false)
    }
    for (const subpath of ['', '/kasir', '/keuangan/transaksi', '/pengaturan']) {
      expect(canOpenDashboardPage(subpath, cashier.permissions)).toBe(true)
    }
  })

  it('sends a restricted role straight to its own page instead of a previous route', () => {
    const cashier = SYSTEM_ROLE_DEFINITIONS.find((role) => role.systemKey === 'cashier')!
    const land = (requested?: string) =>
      resolveWorkspaceLanding('kasir', cashier.permissions, requested)
    expect(land()).toBe('/dasbor/kasir/kasir')
    expect(land('/dasbor/pemilik/keuangan')).toBe('/dasbor/kasir/kasir')
    expect(land('/dasbor/pemilik/pelanggan')).toBe('/dasbor/kasir/kasir')
    expect(land('/dasbor/kasir/keuangan')).toBe('/dasbor/kasir/kasir')
    expect(land('/dasbor?tujuan=%2Fkeuangan')).toBe('/dasbor/kasir/kasir')
    expect(land('/dasbor?tujuan=%2Fpelanggan')).toBe('/dasbor/kasir/pelanggan')
    expect(land('/dasbor/kasir/pelanggan')).toBe('/dasbor/kasir/pelanggan')
  })

  it('resolves role-scoped URLs for custom roles and hides workspace links without role', () => {
    const posItem = items.find((item) => item.href === '/kasir')!
    const adminItem = items.find((item) => item.href === '/dasbor/admin')!
    expect(resolveNavItemHref(posItem, 'kepala-dapur')).toBe('/dasbor/kepala-dapur/kasir')
    expect(resolveNavItemHref(posItem, null)).toBeNull()
    expect(resolveNavItemHref(adminItem, null)).toBe('/dasbor/admin')
    expect(resolveBreadcrumbTrail('/dasbor/kepala-dapur/produk', 'kepala-dapur')).toEqual([
      { label: 'Hari Ini', href: '/dasbor/kepala-dapur' },
      { label: 'Menu Jual' }
    ])
    expect(resolveBreadcrumbTrail('/dasbor/kepala-dapur/produk/bahan', 'kepala-dapur')).toEqual([
      { label: 'Hari Ini', href: '/dasbor/kepala-dapur' },
      { label: 'Bahan Baku' }
    ])
    expect(resolveBreadcrumbTrail('/dasbor/admin/kontrol', null)).toEqual([
      { label: 'Panel Platform', href: '/dasbor/admin' },
      { label: 'Kontrol Platform' }
    ])
  })
})
