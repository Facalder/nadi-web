import 'server-only'
import { and, eq, isNull, or } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import { notificationPreferences, user, workspaces } from '@/server/db/schema'

export type ActiveOwnerEmailRecipient = {
  userId: string
  email: string
  name: string
  workspaceName: string
  mutedCategoriesJson: string | null
}

export async function findActiveOwnerEmailRecipient(
  db: AppDatabase,
  workspaceId: string
): Promise<ActiveOwnerEmailRecipient | null> {
  const rows = await db
    .select({
      userId: user.id,
      email: user.email,
      name: user.name,
      workspaceName: workspaces.name,
      mutedCategoriesJson: notificationPreferences.mutedCategoriesJson
    })
    .from(workspaces)
    .innerJoin(user, eq(user.id, workspaces.ownerId))
    .leftJoin(
      notificationPreferences,
      and(
        eq(notificationPreferences.userId, user.id),
        eq(notificationPreferences.workspaceId, workspaces.id)
      )
    )
    .where(
      and(
        eq(workspaces.id, workspaceId),
        eq(workspaces.status, 'active'),
        isNull(workspaces.deletedAt),
        eq(user.emailVerified, true),
        or(isNull(user.banned), eq(user.banned, false))
      )
    )
    .limit(1)
  return rows[0] ?? null
}

export async function findMutedCategoriesJson(
  db: AppDatabase,
  workspaceId: string,
  userId: string
): Promise<string | null> {
  const rows = await db
    .select({ mutedCategoriesJson: notificationPreferences.mutedCategoriesJson })
    .from(notificationPreferences)
    .where(
      and(
        eq(notificationPreferences.workspaceId, workspaceId),
        eq(notificationPreferences.userId, userId)
      )
    )
    .limit(1)
  return rows[0]?.mutedCategoriesJson ?? null
}

export async function upsertMutedCategories(
  db: AppDatabase,
  input: { workspaceId: string; userId: string; mutedCategoriesJson: string; now: Date }
): Promise<void> {
  await db
    .insert(notificationPreferences)
    .values({
      workspaceId: input.workspaceId,
      userId: input.userId,
      mutedCategoriesJson: input.mutedCategoriesJson,
      updatedAt: input.now
    })
    .onConflictDoUpdate({
      target: [notificationPreferences.userId, notificationPreferences.workspaceId],
      set: { mutedCategoriesJson: input.mutedCategoriesJson, updatedAt: input.now }
    })
}
