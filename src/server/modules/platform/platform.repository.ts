import 'server-only'
import { and, eq } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import { account, auditLogs, platformSettings } from '@/server/db/schema'
import type {
  AnnouncementTone,
  MaintenanceMode,
  ScheduledMaintenanceMode
} from '@/shared/platform-schemas'
import type { PlatformSettingsRow } from './platform.types'

export const DEFAULT_PLATFORM_SETTINGS_ID = 'default'

export async function findPlatformSettings(db: AppDatabase): Promise<PlatformSettingsRow | null> {
  const rows = await db
    .select({
      id: platformSettings.id,
      maintenanceMode: platformSettings.maintenanceMode,
      maintenanceMessage: platformSettings.maintenanceMessage,
      maintenanceEstimatedEndAt: platformSettings.maintenanceEstimatedEndAt,
      maintenanceScheduledStartAt: platformSettings.maintenanceScheduledStartAt,
      maintenanceScheduledMode: platformSettings.maintenanceScheduledMode,
      announcementEnabled: platformSettings.announcementEnabled,
      announcementMessage: platformSettings.announcementMessage,
      announcementTone: platformSettings.announcementTone,
      announcementExpiresAt: platformSettings.announcementExpiresAt,
      registrationEnabled: platformSettings.registrationEnabled,
      aiGlobalPaused: platformSettings.aiGlobalPaused,
      aiGlobalPauseReason: platformSettings.aiGlobalPauseReason,
      supportWhatsapp: platformSettings.supportWhatsapp,
      supportEmail: platformSettings.supportEmail,
      updatedBy: platformSettings.updatedBy,
      createdAt: platformSettings.createdAt,
      updatedAt: platformSettings.updatedAt
    })
    .from(platformSettings)
    .where(eq(platformSettings.id, DEFAULT_PLATFORM_SETTINGS_ID))
    .limit(1)
  return rows[0] ?? null
}

export async function findCredentialPasswordHash(
  db: AppDatabase,
  userId: string
): Promise<string | null> {
  const rows = await db
    .select({ password: account.password })
    .from(account)
    .where(and(eq(account.userId, userId), eq(account.providerId, 'credential')))
    .limit(1)
  return rows[0]?.password ?? null
}

export async function upsertPlatformSettingsWithAuditBatch(
  db: AppDatabase,
  options: {
    maintenanceMode: MaintenanceMode
    maintenanceMessage: string | null
    maintenanceEstimatedEndAt: Date | null
    maintenanceScheduledStartAt: Date | null
    maintenanceScheduledMode: ScheduledMaintenanceMode | null
    announcementEnabled: boolean
    announcementMessage: string | null
    announcementTone: AnnouncementTone
    announcementExpiresAt: Date | null
    registrationEnabled: boolean
    aiGlobalPaused: boolean
    aiGlobalPauseReason: string | null
    supportWhatsapp: string | null
    supportEmail: string | null
    actorId: string
    actorRole: string
    reason: string | null
    diffJson: string
    requestId?: string
    now: Date
  }
): Promise<void> {
  const values = {
    id: DEFAULT_PLATFORM_SETTINGS_ID,
    maintenanceMode: options.maintenanceMode,
    maintenanceMessage: options.maintenanceMessage,
    maintenanceEstimatedEndAt: options.maintenanceEstimatedEndAt,
    maintenanceScheduledStartAt: options.maintenanceScheduledStartAt,
    maintenanceScheduledMode: options.maintenanceScheduledMode,
    announcementEnabled: options.announcementEnabled,
    announcementMessage: options.announcementMessage,
    announcementTone: options.announcementTone,
    announcementExpiresAt: options.announcementExpiresAt,
    registrationEnabled: options.registrationEnabled,
    aiGlobalPaused: options.aiGlobalPaused,
    aiGlobalPauseReason: options.aiGlobalPauseReason,
    supportWhatsapp: options.supportWhatsapp,
    supportEmail: options.supportEmail,
    updatedBy: options.actorId,
    updatedAt: options.now
  }

  await db.batch([
    db
      .insert(platformSettings)
      .values({ ...values, createdAt: options.now })
      .onConflictDoUpdate({
        target: platformSettings.id,
        set: values
      }),
    db.insert(auditLogs).values({
      workspaceId: null,
      requestId: options.requestId ?? null,
      eventCategory: 'platform',
      action: 'platform.controls_updated',
      entityType: 'platform_settings',
      entityId: DEFAULT_PLATFORM_SETTINGS_ID,
      actorId: options.actorId,
      actorRole: options.actorRole,
      humanDiffJson: options.diffJson,
      maskedDataRefsJson: options.reason ? JSON.stringify({ reason: options.reason }) : null,
      executionStatus: 'success',
      occurredAt: options.now
    })
  ])
}
