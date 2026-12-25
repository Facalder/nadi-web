import { readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DASHBOARD_NAV_GROUPS, PINNED_NAV_GROUP } from '@/components/layout/dashboard-nav'
import { resolveBreadcrumbTrail, resolvePageMeta } from '@/components/layout/dashboard-page-meta'

const items = [...DASHBOARD_NAV_GROUPS, PINNED_NAV_GROUP].flatMap((group) => group.items)

describe('dashboard navigation', () => {
  it('lists every dashboard page in the sidebar exactly once', () => {
    const pages = readdirSync('src/app/(dashboard)', { recursive: true })
      .map(String)
      .filter((file) => file.endsWith('page.tsx'))
      .map((file) => `/${file.replace(/\/page\.tsx$/, '')}`)
    expect(items.map((item) => item.href).sort()).toEqual(pages.sort())
  })

  it('names every page the same in the sidebar, guide, and breadcrumb', () => {
    for (const item of items) {
      expect(resolvePageMeta(item.href).title).toBe(item.label)
      expect(resolveBreadcrumbTrail(item.href).at(-1)?.label).toBe(item.label)
    }
  })
})
