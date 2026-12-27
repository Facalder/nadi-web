import 'server-only'
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { BatchItem } from 'drizzle-orm/batch'
import { buildInsertStatements } from '@/server/db/bulk-statements'
import type { AppDatabase } from '@/server/db/client'
import {
  auditLogs,
  menuOptionGroups,
  menuOptions,
  productOptionGroups,
  trash
} from '@/server/db/schema'
import type { OptionGroupInput } from '@/shared/menu-options'

type OptionMutationContext = {
  workspaceId: string
  actorId: string
  actorRole: string
  requestId?: string
  now: Date
}

type OptionRowInput = OptionGroupInput['options'][number]

function buildAudit(
  db: AppDatabase,
  ctx: OptionMutationContext,
  action: string,
  groupId: string
): BatchItem<'sqlite'> {
  return db.insert(auditLogs).values({
    workspaceId: ctx.workspaceId,
    requestId: ctx.requestId ?? null,
    eventCategory: 'pos',
    action,
    entityType: 'menu_option_group',
    entityId: groupId,
    actorId: ctx.actorId,
    actorRole: ctx.actorRole,
    executionStatus: 'success',
    occurredAt: ctx.now
  })
}

function toOptionValues(option: OptionRowInput, sortOrder: number, now: Date) {
  return {
    name: option.name,
    priceDeltaIdr: option.priceDeltaIdr,
    ingredientId: option.ingredientId,
    ingredientQty: option.ingredientId ? option.ingredientQty : null,
    isActive: option.isActive,
    sortOrder,
    updatedAt: now
  }
}

export async function createOptionGroupBatch(
  db: AppDatabase,
  ctx: OptionMutationContext,
  groupId: string,
  input: OptionGroupInput
): Promise<void> {
  await db.batch([
    db.insert(menuOptionGroups).values({
      id: groupId,
      workspaceId: ctx.workspaceId,
      name: input.name,
      minSelect: input.minSelect,
      maxSelect: input.maxSelect,
      createdAt: ctx.now,
      updatedAt: ctx.now
    }),
    ...buildInsertStatements(
      db,
      menuOptions,
      input.options.map((option, index) => ({
        ...toOptionValues(option, index, ctx.now),
        workspaceId: ctx.workspaceId,
        groupId,
        createdAt: ctx.now
      }))
    ),
    buildAudit(db, ctx, 'menu_option_group_created', groupId)
  ])
}

export async function updateOptionGroupBatch(
  db: AppDatabase,
  ctx: OptionMutationContext,
  groupId: string,
  input: OptionGroupInput,
  removedOptionIds: string[]
): Promise<void> {
  const ordered = input.options.map((option, sortOrder) => ({ option, sortOrder }))
  const ownOption = (optionId: string) =>
    and(
      eq(menuOptions.id, optionId),
      eq(menuOptions.groupId, groupId),
      eq(menuOptions.workspaceId, ctx.workspaceId),
      isNull(menuOptions.deletedAt)
    )
  await db.batch([
    db
      .update(menuOptionGroups)
      .set({
        name: input.name,
        minSelect: input.minSelect,
        maxSelect: input.maxSelect,
        updatedAt: ctx.now
      })
      .where(
        and(
          eq(menuOptionGroups.id, groupId),
          eq(menuOptionGroups.workspaceId, ctx.workspaceId),
          isNull(menuOptionGroups.deletedAt)
        )
      ),
    ...removedOptionIds.map((optionId) =>
      db
        .update(menuOptions)
        .set({ deletedAt: ctx.now, deletedBy: ctx.actorId, updatedAt: ctx.now })
        .where(ownOption(optionId))
    ),
    ...ordered.flatMap(({ option, sortOrder }) =>
      option.id
        ? [
            db
              .update(menuOptions)
              .set(toOptionValues(option, sortOrder, ctx.now))
              .where(ownOption(option.id))
          ]
        : []
    ),
    ...buildInsertStatements(
      db,
      menuOptions,
      ordered
        .filter(({ option }) => !option.id)
        .map(({ option, sortOrder }) => ({
          ...toOptionValues(option, sortOrder, ctx.now),
          workspaceId: ctx.workspaceId,
          groupId,
          createdAt: ctx.now
        }))
    ),
    buildAudit(db, ctx, 'menu_option_group_updated', groupId)
  ])
}

export async function softDeleteOptionGroupBatch(
  db: AppDatabase,
  ctx: OptionMutationContext,
  params: { groupId: string; name: string; purgeAfter: Date }
): Promise<void> {
  await db.batch([
    db
      .update(menuOptionGroups)
      .set({ deletedAt: ctx.now, deletedBy: ctx.actorId, updatedAt: ctx.now })
      .where(
        and(
          eq(menuOptionGroups.id, params.groupId),
          eq(menuOptionGroups.workspaceId, ctx.workspaceId),
          isNull(menuOptionGroups.deletedAt)
        )
      ),
    db.insert(trash).values({
      workspaceId: ctx.workspaceId,
      entityType: 'menu_option_group',
      entityId: params.groupId,
      displayName: params.name,
      snapshotJson: JSON.stringify({ id: params.groupId, name: params.name }),
      deletedBy: ctx.actorId,
      deletedAt: ctx.now,
      purgeAfter: params.purgeAfter
    }),
    buildAudit(db, ctx, 'menu_option_group_soft_deleted', params.groupId)
  ])
}

export function buildReplaceProductGroups(
  db: AppDatabase,
  params: {
    workspaceId: string
    productId: string
    groupIds: string[]
    actorId: string
    now: Date
  }
): BatchItem<'sqlite'>[] {
  return [
    db
      .update(productOptionGroups)
      .set({ deletedAt: params.now, deletedBy: params.actorId, updatedAt: params.now })
      .where(
        and(
          eq(productOptionGroups.workspaceId, params.workspaceId),
          eq(productOptionGroups.productId, params.productId),
          isNull(productOptionGroups.deletedAt),
          sql`EXISTS (SELECT 1 FROM menu_option_groups AS g WHERE g.id = ${productOptionGroups.groupId} AND g.deleted_at IS NULL)`
        )
      ),
    ...buildInsertStatements(
      db,
      productOptionGroups,
      params.groupIds.map((groupId, sortOrder) => ({
        workspaceId: params.workspaceId,
        productId: params.productId,
        groupId,
        sortOrder,
        createdAt: params.now,
        updatedAt: params.now
      }))
    )
  ]
}
