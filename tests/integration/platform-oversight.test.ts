import { eq } from 'drizzle-orm'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { session, workspaces } from '@/server/db/schema'
import { getTestEmailOutbox } from '@/server/mail/resend'
import type { CursorPage } from '@/shared/api-contract'
import type {
  AdminAuditDto,
  AdminUserDto,
  MonitoringSystemDto,
  MonitoringTrendsDto
} from '@/shared/monitoring-schemas'
import { createMonitoringFixture, type MonitoringFixture } from '../support/monitoring-fixture'

let fx: MonitoringFixture

beforeAll(async () => {
  fx = await createMonitoringFixture()
})

beforeEach(() => fx.reset())

describe('admin tidak punya toko', () => {
  it('menolak admin membuat toko dan tidak memberinya toko aktif', async () => {
    const created = await fx.api('POST', '/workspaces', {
      name: 'Toko Admin',
      businessType: 'coffee_shop'
    })
    expect(created).toMatchObject({ status: 403, code: 'ADMIN_HAS_NO_WORKSPACE' })

    await fx.db
      .update(session)
      .set({ activeWorkspaceId: fx.actors.workspaceId })
      .where(eq(session.userId, fx.adminId))
    const me = await fx.api<{ activeWorkspace: unknown; workspaces: unknown[] }>('GET', '/auth/me')
    expect(me.data).toMatchObject({ activeWorkspace: null, workspaces: [] })
  })

  it('menutup semua endpoint pengawasan untuk pemilik toko', async () => {
    const paths = [
      '/admin/monitoring/overview',
      '/admin/monitoring/trends',
      '/admin/monitoring/system',
      '/admin/monitoring/incidents',
      '/admin/users',
      '/admin/audit'
    ]
    for (const path of paths) {
      expect((await fx.api('GET', path, undefined, fx.actors.ownerCookie)).status).toBe(403)
    }
    expect((await fx.api('POST', '/admin/monitoring/run', {}, fx.actors.ownerCookie)).status).toBe(
      403
    )
  })
})

describe('halaman pengawasan', () => {
  it('menyajikan tren, kesehatan sistem, dan perjalanan toko', async () => {
    await fx.recordServerErrors(4, new Date())
    const trends = await fx.api<MonitoringTrendsDto>('GET', '/admin/monitoring/trends?days=14')
    expect(trends.data.series).toHaveLength(14)
    expect(trends.data.series.at(-1)!.errors).toBe(4)
    expect(trends.data.journey.registered).toBeGreaterThanOrEqual(1)
    expect(JSON.stringify(trends.data)).not.toContain(fx.actors.workspaceId)

    const system = await fx.api<MonitoringSystemDto>('GET', '/admin/monitoring/system')
    expect(system.data.services.map((item) => item.key)).toEqual([
      'database',
      'cache',
      'schedule',
      'email',
      'assistant'
    ])
    expect(system.data.errorGroups[0]).toMatchObject({ occurrences: 4, code: 'INTERNAL_ERROR' })
    expect((await fx.api('GET', '/admin/monitoring/trends?days=999')).status).toBe(422)
  })

  it('memblokir akun pemilik, mengeluarkan sesinya, lalu membukanya lagi', async () => {
    const [owner] = await fx.db
      .select({ id: workspaces.ownerId })
      .from(workspaces)
      .where(eq(workspaces.id, fx.actors.workspaceId))
    const path = `/admin/users/${owner!.id}/access`
    const input = { action: 'block', reason: 'Dugaan penyalahgunaan', currentPassword: 'salah' }
    expect((await fx.api('POST', path, input)).status).toBeGreaterThanOrEqual(400)

    const blocked = await fx.api('POST', path, { ...input, currentPassword: fx.actors.password })
    expect(blocked).toMatchObject({ status: 200, data: { blocked: true } })
    const me = await fx.api('GET', '/auth/me', undefined, fx.actors.ownerCookie)
    expect(me.status).toBe(401)
    expect(getTestEmailOutbox()).toHaveLength(1)

    const users = await fx.api<CursorPage<AdminUserDto>>('GET', '/admin/users?status=blocked')
    expect(users.data.items).toMatchObject([{ id: owner!.id, ownedStoresCount: 1, blocked: true }])

    const opened = await fx.api('POST', path, {
      ...input,
      action: 'unblock',
      currentPassword: fx.actors.password
    })
    expect(opened).toMatchObject({ status: 200, data: { blocked: false } })

    const audit = await fx.api<CursorPage<AdminAuditDto>>('GET', '/admin/audit?category=platform')
    const actions = audit.data.items.map((item) => item.action)
    expect(actions).toEqual(
      expect.arrayContaining(['platform.user_blocked', 'platform.user_unblocked'])
    )
    const self = await fx.api('POST', `/admin/users/${fx.adminId}/access`, {
      ...input,
      currentPassword: fx.actors.password
    })
    expect(self).toMatchObject({ status: 403, code: 'ADMIN_ACCOUNT_PROTECTED' })
  })
})
