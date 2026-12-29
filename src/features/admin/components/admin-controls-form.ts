import {
  updatePlatformControlsSchema,
  type AdminPlatformControlsDto,
  type UpdatePlatformControlsInput
} from '@/shared/platform-schemas'
import type { ControlsFormValues } from './admin-maintenance-card'

function toLocalDateTimeInput(iso: string | null): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function toIsoOrNull(localValue: string): string | null {
  const trimmed = localValue.trim()
  if (!trimmed) return null
  const parsed = new Date(trimmed)
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString()
}

export function toFormValues(dto: AdminPlatformControlsDto): ControlsFormValues {
  return {
    maintenanceMode: dto.maintenanceMode,
    maintenanceMessage: dto.maintenanceMessage ?? '',
    maintenanceEstimatedEndAt: toLocalDateTimeInput(dto.maintenanceEstimatedEndAt),
    maintenanceScheduledStartAt: toLocalDateTimeInput(dto.maintenanceScheduledStartAt),
    maintenanceScheduledMode: dto.maintenanceScheduledMode ?? 'full',
    announcementEnabled: dto.announcementEnabled,
    announcementMessage: dto.announcementMessage ?? '',
    announcementTone: dto.announcementTone,
    announcementExpiresAt: toLocalDateTimeInput(dto.announcementExpiresAt),
    registrationEnabled: dto.registrationEnabled,
    aiGlobalPaused: dto.aiGlobalPaused,
    aiGlobalPauseReason: dto.aiGlobalPauseReason ?? '',
    supportWhatsapp: dto.supportWhatsapp ?? '',
    supportEmail: dto.supportEmail ?? ''
  }
}

export function buildControlsPayload(values: ControlsFormValues): UpdatePlatformControlsInput {
  const scheduledStart = toIsoOrNull(values.maintenanceScheduledStartAt)
  return {
    maintenanceMode: values.maintenanceMode,
    maintenanceMessage: values.maintenanceMessage.trim() || null,
    maintenanceEstimatedEndAt: toIsoOrNull(values.maintenanceEstimatedEndAt),
    maintenanceScheduledStartAt: scheduledStart,
    maintenanceScheduledMode: scheduledStart ? values.maintenanceScheduledMode : null,
    announcementEnabled: values.announcementEnabled,
    announcementMessage: values.announcementMessage.trim() || null,
    announcementTone: values.announcementTone,
    announcementExpiresAt: toIsoOrNull(values.announcementExpiresAt),
    registrationEnabled: values.registrationEnabled,
    aiGlobalPaused: values.aiGlobalPaused,
    aiGlobalPauseReason: values.aiGlobalPauseReason.trim() || null,
    supportWhatsapp: values.supportWhatsapp.trim() || null,
    supportEmail: values.supportEmail.trim() || null
  }
}

export function buildEndMaintenancePayload(
  initial: AdminPlatformControlsDto
): UpdatePlatformControlsInput {
  return {
    ...buildControlsPayload(toFormValues(initial)),
    maintenanceMode: 'normal',
    maintenanceScheduledStartAt: null,
    maintenanceScheduledMode: null,
    maintenanceEstimatedEndAt: null
  }
}

export function validateControls(candidate: UpdatePlatformControlsInput) {
  const parsed = updatePlatformControlsSchema.safeParse(candidate)
  const errors: Partial<Record<keyof ControlsFormValues, string>> = {}
  for (const issue of parsed.error?.issues ?? []) {
    const key = issue.path[0] as keyof ControlsFormValues | undefined
    if (key && !errors[key]) errors[key] = issue.message
  }
  return { data: parsed.data, errors }
}
