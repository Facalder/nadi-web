import 'server-only'
import { BadRequestError, UnauthorizedError } from '@/server/api/errors'
import { bumpModuleCache, requireDb } from '@/server/api/module-helpers'
import { verifyPassword } from '@/server/auth/password'
import { getCacheStore } from '@/server/cache'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import { createDbClient } from '@/server/db/client'
import { getServerEnv } from '@/server/env'
import { getLogger } from '@/server/logging/logger'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import {
  requiresControlReauth,
  type AdminPlatformControlsDto,
  type PublicPlatformStatusDto,
  type UpdatePlatformControlsInput
} from '@/shared/platform-schemas'
import {
  defaultControls,
  hydrateControls,
  mapToAdminPlatformControls,
  mapToPublicPlatformStatus,
  parseDateOrNull,
  toCachedSettings,
  type CachedPlatformSettings
} from './platform-mapper'
import {
  findCredentialPasswordHash,
  findPlatformSettings,
  upsertPlatformSettingsWithAuditBatch
} from './platform.repository'
import type { EffectivePlatformControls } from './platform.types'

const PLATFORM_CACHE_NAMESPACE = 'platform'

export async function getEffectivePlatformControls(
  bindings: RuntimeBindings,
  now = new Date()
): Promise<EffectivePlatformControls> {
  if (!bindings.DB) {
    return defaultControls()
  }
  const store = getCacheStore(bindings.CACHE_KV, bindings)
  let cacheVersion: number | null = null
  try {
    cacheVersion = await store.getVersion(PLATFORM_CACHE_NAMESPACE)
    const cached = await store.get<CachedPlatformSettings>(
      `${PLATFORM_CACHE_NAMESPACE}:v${cacheVersion}:settings`
    )
    if (cached) {
      return hydrateControls(cached, now)
    }
  } catch (error) {
    getLogger().warn({ err: error }, 'Gagal membaca cache pengaturan platform')
  }

  try {
    const row = await findPlatformSettings(createDbClient(bindings.DB))
    if (!row) {
      return defaultControls()
    }
    const serialized = toCachedSettings(row)
    try {
      const version = cacheVersion ?? (await store.getVersion(PLATFORM_CACHE_NAMESPACE))
      const ttl = Math.max(60, getServerEnv(bindings).CACHE_MIN_TTL_SECONDS)
      await store.set(`${PLATFORM_CACHE_NAMESPACE}:v${version}:settings`, serialized, ttl)
    } catch (error) {
      getLogger().warn({ err: error }, 'Gagal menulis cache pengaturan platform')
    }
    return hydrateControls(serialized, now)
  } catch (error) {
    getLogger().warn(
      { err: error },
      'Gagal membaca pengaturan platform dari D1, membuka mode normal'
    )
    return defaultControls()
  }
}

export async function getPublicPlatformStatus(
  bindings: RuntimeBindings,
  now = new Date()
): Promise<PublicPlatformStatusDto> {
  const controls = await getEffectivePlatformControls(bindings, now)
  return mapToPublicPlatformStatus(controls, now, bindings.CF_VERSION_METADATA?.id || 'local')
}

export async function getAdminPlatformControls(
  bindings: RuntimeBindings,
  now = new Date()
): Promise<AdminPlatformControlsDto> {
  const controls = await getEffectivePlatformControls(bindings, now)
  return mapToAdminPlatformControls(controls)
}

export async function verifyAdminReauthPassword(
  bindings: RuntimeBindings,
  userId: string,
  currentPassword: string | undefined
): Promise<void> {
  if (!currentPassword || currentPassword.trim().length === 0) {
    throw new BadRequestError(
      'Masukkan kata sandi akunmu untuk mengonfirmasi perubahan penting ini',
      'REAUTH_PASSWORD_REQUIRED'
    )
  }
  const db = requireDb(bindings)
  const hash = await findCredentialPasswordHash(db, userId)
  if (!hash) {
    throw new UnauthorizedError('Kredensial akun tidak ditemukan')
  }
  const ok = await verifyPassword({ hash, password: currentPassword })
  if (!ok) {
    throw new BadRequestError(
      'Kata sandi yang kamu masukkan tidak sesuai',
      'INVALID_CURRENT_PASSWORD'
    )
  }
}

export async function updateAdminPlatformControls(
  actor: AuthActor,
  input: UpdatePlatformControlsInput,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<AdminPlatformControlsDto> {
  const now = new Date()
  const current = await getAdminPlatformControls(bindings, now)
  const needsReauth = requiresControlReauth(current, {
    maintenanceMode: input.maintenanceMode,
    maintenanceScheduledStartAt: input.maintenanceScheduledStartAt ?? null,
    maintenanceScheduledMode: input.maintenanceScheduledMode ?? null,
    registrationEnabled: input.registrationEnabled,
    aiGlobalPaused: input.aiGlobalPaused
  })

  if (needsReauth) {
    if (!input.reason || input.reason.trim().length < 3) {
      throw new BadRequestError(
        'Alasan perubahan wajib diisi minimal 3 karakter untuk aksi ini',
        'REASON_REQUIRED'
      )
    }
    await verifyAdminReauthPassword(bindings, actor.userId, input.currentPassword)
  }

  const db = requireDb(bindings)
  const scheduledStartAt = parseDateOrNull(input.maintenanceScheduledStartAt)
  const scheduledMode = scheduledStartAt ? (input.maintenanceScheduledMode ?? 'full') : null
  const diff = {
    before: {
      maintenanceMode: current.maintenanceMode,
      maintenanceScheduledStartAt: current.maintenanceScheduledStartAt,
      registrationEnabled: current.registrationEnabled,
      aiGlobalPaused: current.aiGlobalPaused,
      announcementEnabled: current.announcementEnabled
    },
    after: {
      maintenanceMode: input.maintenanceMode,
      maintenanceScheduledStartAt: input.maintenanceScheduledStartAt ?? null,
      registrationEnabled: input.registrationEnabled,
      aiGlobalPaused: input.aiGlobalPaused,
      announcementEnabled: input.announcementEnabled
    }
  }

  await upsertPlatformSettingsWithAuditBatch(db, {
    maintenanceMode: input.maintenanceMode,
    maintenanceMessage: input.maintenanceMessage ?? null,
    maintenanceEstimatedEndAt: parseDateOrNull(input.maintenanceEstimatedEndAt),
    maintenanceScheduledStartAt: scheduledStartAt,
    maintenanceScheduledMode: scheduledMode,
    announcementEnabled: input.announcementEnabled,
    announcementMessage: input.announcementMessage ?? null,
    announcementTone: input.announcementTone,
    announcementExpiresAt: parseDateOrNull(input.announcementExpiresAt),
    registrationEnabled: input.registrationEnabled,
    aiGlobalPaused: input.aiGlobalPaused,
    aiGlobalPauseReason: input.aiGlobalPauseReason ?? null,
    supportWhatsapp: input.supportWhatsapp ?? null,
    supportEmail: input.supportEmail ?? null,
    actorId: actor.userId,
    actorRole: actor.role,
    reason: input.reason?.trim() || null,
    diffJson: JSON.stringify(diff),
    requestId,
    now
  })

  try {
    await bumpModuleCache(PLATFORM_CACHE_NAMESPACE, bindings)
  } catch (error) {
    getLogger().warn({ err: error }, 'Gagal memperbarui versi cache platform setelah simpan')
  }

  return getAdminPlatformControls(bindings, now)
}
