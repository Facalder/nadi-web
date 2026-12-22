import { applyD1Migrations, type D1Migration } from 'cloudflare:test'
import { env as cfEnv } from 'cloudflare:workers'
import { and, eq, isNull } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { toAppError } from '@/server/api/errors'
import { createDbClient, type AppDatabase } from '@/server/db/client'
import {
  trash,
  user,
  workspaceAiPolicies,
  workspaceMembers,
  workspaceRoles,
  workspaces
} from '@/server/db/schema'

type TestBindings = {
  DB: D1Database
  TEST_MIGRATIONS: D1Migration[]
}

async function expectErrorStatus(action: () => Promise<unknown>, status: number): Promise<void> {
  let captured: unknown = null
  try {
    await action()
  } catch (error) {
    captured = error
  }
  expect(toAppError(captured).statusCode).toBe(status)
}

async function seedOwnerWorkspaceWithRoles(db: AppDatabase, suffix: string) {
  const ownerId = crypto.randomUUID()
  const workspaceId = crypto.randomUUID()
  const ownerRoleId = crypto.randomUUID()
  const baristaRoleId = crypto.randomUUID()

  await db.batch([
    db.insert(user).values({
      id: ownerId,
      name: `Owner ${suffix}`,
      email: `owner-${suffix}@nadi.test`,
      emailVerified: true
    }),
    db.insert(workspaces).values({
      id: workspaceId,
      ownerId,
      name: `Toko ${suffix}`,
      slug: `toko-${suffix}`,
      businessType: 'coffee_shop'
    }),
    db.insert(workspaceAiPolicies).values({ workspaceId }),
    db.insert(workspaceRoles).values({
      id: ownerRoleId,
      workspaceId,
      systemKey: 'owner',
      slug: 'owner',
      name: 'Pemilik',
      isSystem: true,
      permissionsJson: '["*"]',
      createdBy: ownerId
    }),
    db.insert(workspaceRoles).values({
      id: baristaRoleId,
      workspaceId,
      systemKey: null,
      slug: 'kepala-barista',
      name: 'Kepala Barista',
      isSystem: false,
      permissionsJson: '["pos:transact","products:manage"]',
      maxPoAmountIdr: 2500000,
      maxDiscountPercent: 20,
      createdBy: ownerId
    }),
    db.insert(workspaceMembers).values({
      workspaceId,
      userId: ownerId,
      roleId: ownerRoleId,
      addedBy: ownerId
    })
  ])

  return { ownerId, workspaceId, ownerRoleId, baristaRoleId }
}

describe('Integrasi Custom Roles & Provisioning Karyawan Mode B di workerd', () => {
  const bindings = cfEnv as unknown as TestBindings

  beforeAll(async () => {
    await applyD1Migrations(bindings.DB, bindings.TEST_MIGRATIONS)
  })

  it('mendukung custom roles, provisioning karyawan Mode B, dan query relasional', async () => {
    const db = createDbClient(bindings.DB)
    const { ownerId, workspaceId, baristaRoleId } = await seedOwnerWorkspaceWithRoles(db, 'modeb')
    const employeeId = crypto.randomUUID()
    const memberId = crypto.randomUUID()

    await db.batch([
      db.insert(user).values({
        id: employeeId,
        name: 'Sari Barista',
        email: 'sari-modeb@nadi.test',
        emailVerified: true,
        role: 'staff',
        mustChangePassword: true,
        provisionedBy: ownerId
      }),
      db.insert(workspaceMembers).values({
        id: memberId,
        workspaceId,
        userId: employeeId,
        roleId: baristaRoleId,
        employeeCode: 'EMP-001',
        jobTitle: 'Kepala Barista Pagi',
        extraPermissionsJson: JSON.stringify({ grant: ['pos:void'], revoke: [] }),
        addedBy: ownerId
      })
    ])

    const [employeeRow] = await db
      .select({
        role: user.role,
        mustChangePassword: user.mustChangePassword,
        provisionedBy: user.provisionedBy
      })
      .from(user)
      .where(eq(user.id, employeeId))

    expect(employeeRow).toEqual({ role: 'staff', mustChangePassword: true, provisionedBy: ownerId })

    const memberDetail = await db.query.workspaceMembers.findFirst({
      where: and(eq(workspaceMembers.id, memberId), isNull(workspaceMembers.deletedAt)),
      with: { role: true, user: true, addedByUser: true }
    })

    expect(memberDetail?.role.slug).toBe('kepala-barista')
    expect(memberDetail?.role.isSystem).toBe(false)
    expect(memberDetail?.role.maxPoAmountIdr).toBe(2500000)
    expect(memberDetail?.employeeCode).toBe('EMP-001')
    expect(memberDetail?.addedByUser?.id).toBe(ownerId)
  })
})

describe('Integrasi Constraint Custom Roles di workerd', () => {
  const bindings = cfEnv as unknown as TestBindings

  beforeAll(async () => {
    await applyD1Migrations(bindings.DB, bindings.TEST_MIGRATIONS)
  })

  it('menegakkan unique parsial, CHECK batas policy, dan FK restrict pada workspace_roles', async () => {
    const db = createDbClient(bindings.DB)
    const { workspaceId, ownerRoleId } = await seedOwnerWorkspaceWithRoles(db, 'checks')

    await expectErrorStatus(
      () =>
        db.insert(workspaceRoles).values({
          workspaceId,
          slug: 'kepala-barista',
          name: 'Duplikat Slug',
          permissionsJson: '[]'
        }),
      409
    )
    await expectErrorStatus(
      () =>
        db.insert(workspaceRoles).values({
          workspaceId,
          systemKey: 'owner',
          slug: 'owner-2',
          name: 'Duplikat System Key',
          permissionsJson: '[]'
        }),
      409
    )
    await expectErrorStatus(
      () =>
        db.insert(workspaceRoles).values({
          workspaceId,
          slug: 'neg-po',
          name: 'Invalid PO',
          permissionsJson: '[]',
          maxPoAmountIdr: -1
        }),
      400
    )
    await expectErrorStatus(
      () =>
        db.insert(workspaceRoles).values({
          workspaceId,
          slug: 'over-discount',
          name: 'Invalid Discount',
          permissionsJson: '[]',
          maxDiscountPercent: 101
        }),
      400
    )
    await expectErrorStatus(
      () => db.delete(workspaceRoles).where(eq(workspaceRoles.id, ownerRoleId)),
      400
    )
  })
})

describe('Integrasi Soft-Delete Member & Query Plan di workerd', () => {
  const bindings = cfEnv as unknown as TestBindings

  beforeAll(async () => {
    await applyD1Migrations(bindings.DB, bindings.TEST_MIGRATIONS)
  })

  it('mendukung employee_code unik parsial, soft-delete ke trash, dan index query plan', async () => {
    const db = createDbClient(bindings.DB)
    const { ownerId, workspaceId, baristaRoleId } = await seedOwnerWorkspaceWithRoles(db, 'soft')
    const employeeId = crypto.randomUUID()
    const memberId = crypto.randomUUID()
    const now = new Date()

    await db.batch([
      db.insert(user).values({
        id: employeeId,
        name: 'Budi Kasir',
        email: 'budi-soft@nadi.test',
        emailVerified: true,
        role: 'staff',
        mustChangePassword: true,
        provisionedBy: ownerId
      }),
      db.insert(workspaceMembers).values({
        id: memberId,
        workspaceId,
        userId: employeeId,
        roleId: baristaRoleId,
        employeeCode: 'EMP-100',
        addedBy: ownerId
      })
    ])

    await expectErrorStatus(
      () =>
        db.insert(workspaceMembers).values({
          workspaceId,
          userId: ownerId,
          roleId: baristaRoleId,
          employeeCode: 'EMP-100'
        }),
      409
    )

    await db.batch([
      db
        .update(workspaceMembers)
        .set({ deletedAt: now, deletedBy: ownerId, isActive: false })
        .where(eq(workspaceMembers.id, memberId)),
      db.insert(trash).values({
        workspaceId,
        entityType: 'workspace_member',
        entityId: memberId,
        displayName: 'Budi Kasir',
        snapshotJson: JSON.stringify({ id: memberId, employeeCode: 'EMP-100' }),
        deletedBy: ownerId,
        purgeAfter: new Date(now.getTime() + 86400000)
      })
    ])

    const [readdedMember] = await db
      .insert(workspaceMembers)
      .values({
        workspaceId,
        userId: employeeId,
        roleId: baristaRoleId,
        employeeCode: 'EMP-100',
        addedBy: ownerId
      })
      .returning({ id: workspaceMembers.id })

    expect(readdedMember.id).not.toBe(memberId)

    const memberPlan = await bindings.DB.prepare(
      'EXPLAIN QUERY PLAN SELECT id, user_id, role_id FROM workspace_members WHERE workspace_id = ? AND is_active = 1 AND deleted_at IS NULL ORDER BY created_at'
    )
      .bind(workspaceId)
      .all<{ detail: string }>()
    expect(memberPlan.results.map((r) => r.detail).join(' ')).toContain(
      'idx_workspace_members_ws_active_created'
    )

    const rolePlan = await bindings.DB.prepare(
      'EXPLAIN QUERY PLAN SELECT id, name FROM workspace_roles WHERE workspace_id = ? AND is_system = 0 AND deleted_at IS NULL ORDER BY created_at'
    )
      .bind(workspaceId)
      .all<{ detail: string }>()
    expect(rolePlan.results.map((r) => r.detail).join(' ')).toContain(
      'idx_workspace_roles_ws_active_created'
    )
  })
})
