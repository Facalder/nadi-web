import { readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  DASHBOARD_NAV_GROUPS,
  PINNED_NAV_GROUP,
  resolveNavItemHref
} from '@/components/layout/dashboard-nav'
import { resolveBreadcrumbTrail, resolvePageMeta } from '@/components/layout/dashboard-page-meta'

const items = [...DASHBOARD_NAV_GROUPS, PINNED_NAV_GROUP].flatMap((group) => group.items)

describe('dashboard navigation', () => {
  it('lists every dashboard page in the sidebar exactly once', () => {
    const pages = readdirSync('src/app/(dasbor)/dasbor', { recursive: true })
      .map(String)
      .filter((file) => file.endsWith('page.tsx') && file !== 'page.tsx')
      .map((file) => {
        if (file === 'admin/page.tsx') return '/dasbor/admin'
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

  it('resolves role-scoped URLs for custom roles and hides workspace links without role', () => {
    const posItem = items.find((item) => item.href === '/kasir')!
    const adminItem = items.find((item) => item.isAbsoluteHref)!
    expect(resolveNavItemHref(posItem, 'kepala-dapur')).toBe('/dasbor/kepala-dapur/kasir')
    expect(resolveNavItemHref(posItem, null)).toBeNull()
    expect(resolveNavItemHref(adminItem, null)).toBe('/dasbor/admin')
    expect(resolveBreadcrumbTrail('/dasbor/kepala-dapur/produk', 'kepala-dapur')).toEqual([
      { label: 'Hari Ini', href: '/dasbor/kepala-dapur' },
      { label: 'Menu & Stok' }
    ])
  })
})
