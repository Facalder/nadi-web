import { z } from 'zod'

export const MAINTENANCE_MODES = ['normal', 'read_only', 'full'] as const
export type MaintenanceMode = (typeof MAINTENANCE_MODES)[number]

export const SCHEDULED_MAINTENANCE_MODES = ['read_only', 'full'] as const
export type ScheduledMaintenanceMode = (typeof SCHEDULED_MAINTENANCE_MODES)[number]

export const ANNOUNCEMENT_TONES = ['info', 'warning'] as const
export type AnnouncementTone = (typeof ANNOUNCEMENT_TONES)[number]

export const SYSTEM_CRON_RUN_STATUSES = ['completed', 'failed', 'skipped_maintenance'] as const
export type SystemCronRunStatus = (typeof SYSTEM_CRON_RUN_STATUSES)[number]

export const SYSTEM_ERROR_SOURCES = ['server_api', 'client_ui', 'email_resend', 'worker'] as const
export type SystemErrorSource = (typeof SYSTEM_ERROR_SOURCES)[number]

export const CLIENT_ERROR_CODES = [
  'RENDER_ERROR',
  'GLOBAL_ERROR',
  'CHUNK_LOAD_ERROR',
  'VERSION_MISMATCH',
  'UNHANDLED_REJECTION'
] as const
export type ClientErrorCode = (typeof CLIENT_ERROR_CODES)[number]

export const ADMIN_STUCK_FILTERS = ['all', 'any', 'empty_catalog', 'high_void'] as const
export type AdminStuckFilter = (typeof ADMIN_STUCK_FILTERS)[number]

const OPTIONAL_WHATSAPP_RE = /^[0-9+\-\s()]{8,24}$/

const optionalShortText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Maksimal ${max} karakter`)
    .transform((value) => (value.length > 0 ? value : null))
    .nullable()
    .optional()

const optionalIsoDate = z
  .string()
  .trim()
  .refine((value) => value.length === 0 || !Number.isNaN(Date.parse(value)), {
    message: 'Format tanggal dan waktu tidak valid'
  })
  .transform((value) => (value.length > 0 ? new Date(value).toISOString() : null))
  .nullable()
  .optional()

export const updatePlatformControlsSchema = z
  .object({
    maintenanceMode: z.enum(MAINTENANCE_MODES),
    maintenanceMessage: optionalShortText(400),
    maintenanceEstimatedEndAt: optionalIsoDate,
    maintenanceScheduledStartAt: optionalIsoDate,
    maintenanceScheduledMode: z.enum(SCHEDULED_MAINTENANCE_MODES).nullable().optional(),
    announcementEnabled: z.boolean(),
    announcementMessage: optionalShortText(300),
    announcementTone: z.enum(ANNOUNCEMENT_TONES),
    announcementExpiresAt: optionalIsoDate,
    registrationEnabled: z.boolean(),
    aiGlobalPaused: z.boolean(),
    aiGlobalPauseReason: optionalShortText(300),
    supportWhatsapp: z
      .string()
      .trim()
      .max(24, 'Nomor WhatsApp maksimal 24 karakter')
      .refine((value) => value.length === 0 || OPTIONAL_WHATSAPP_RE.test(value), {
        message: 'Format nomor WhatsApp tidak valid'
      })
      .transform((value) => (value.length > 0 ? value : null))
      .nullable()
      .optional(),
    supportEmail: z
      .string()
      .trim()
      .max(160, 'Email bantuan maksimal 160 karakter')
      .refine((value) => value.length === 0 || z.email().safeParse(value).success, {
        message: 'Format email bantuan tidak valid'
      })
      .transform((value) => (value.length > 0 ? value : null))
      .nullable()
      .optional(),
    reason: z.string().trim().max(300, 'Alasan maksimal 300 karakter').optional(),
    currentPassword: z.string().max(128).optional()
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.announcementEnabled && !data.announcementMessage) {
      ctx.addIssue({
        code: 'custom',
        path: ['announcementMessage'],
        message: 'Isi pengumuman wajib ditulis saat pengumuman aktif'
      })
    }
    if (data.maintenanceScheduledStartAt && !data.maintenanceScheduledMode) {
      ctx.addIssue({
        code: 'custom',
        path: ['maintenanceScheduledMode'],
        message: 'Pilih tingkat pemeliharaan untuk jadwal yang diatur'
      })
    }
    if (
      data.maintenanceEstimatedEndAt &&
      data.maintenanceScheduledStartAt &&
      Date.parse(data.maintenanceEstimatedEndAt) <= Date.parse(data.maintenanceScheduledStartAt)
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['maintenanceEstimatedEndAt'],
        message: 'Perkiraan selesai harus setelah waktu mulai terjadwal'
      })
    }
  })

export type UpdatePlatformControlsInput = z.infer<typeof updatePlatformControlsSchema>

export const clientErrorReportSchema = z
  .object({
    code: z.enum(CLIENT_ERROR_CODES),
    routePattern: z
      .string()
      .trim()
      .min(1)
      .max(120)
      .regex(/^\/[a-zA-Z0-9/_:-]*$/, 'Format rute tidak valid'),
    digest: z
      .string()
      .trim()
      .max(64)
      .regex(/^[a-zA-Z0-9_-]+$/, 'Format kode referensi tidak valid')
      .optional(),
    count: z.number().int().min(1).max(20).optional()
  })
  .strict()

export type ClientErrorReportInput = z.infer<typeof clientErrorReportSchema>

export type PublicPlatformStatusDto = {
  maintenanceMode: MaintenanceMode
  configuredMode: MaintenanceMode
  maintenanceMessage: string | null
  maintenanceEstimatedEndAt: string | null
  scheduledMaintenance: {
    startAt: string
    mode: ScheduledMaintenanceMode
    message: string | null
    estimatedEndAt: string | null
  } | null
  announcement: {
    enabled: boolean
    message: string
    tone: AnnouncementTone
    expiresAt: string | null
  } | null
  registrationEnabled: boolean
  aiGlobalPaused: boolean
  aiGlobalPauseReason: string | null
  supportContact: {
    whatsapp: string | null
    email: string | null
  }
  appVersion: string
  serverTime: string
}

export type AdminPlatformControlsDto = {
  maintenanceMode: MaintenanceMode
  effectiveMaintenanceMode: MaintenanceMode
  maintenanceMessage: string | null
  maintenanceEstimatedEndAt: string | null
  maintenanceScheduledStartAt: string | null
  maintenanceScheduledMode: ScheduledMaintenanceMode | null
  announcementEnabled: boolean
  announcementMessage: string | null
  announcementTone: AnnouncementTone
  announcementExpiresAt: string | null
  registrationEnabled: boolean
  aiGlobalPaused: boolean
  aiGlobalPauseReason: string | null
  supportWhatsapp: string | null
  supportEmail: string | null
  updatedBy: string | null
  updatedAt: string | null
}

export function resolveEffectiveMaintenanceMode(
  input: {
    maintenanceMode: MaintenanceMode
    maintenanceScheduledStartAt: Date | null
    maintenanceScheduledMode: ScheduledMaintenanceMode | null
  },
  now: Date
): MaintenanceMode {
  if (input.maintenanceMode !== 'normal') {
    return input.maintenanceMode
  }
  if (
    input.maintenanceScheduledStartAt &&
    input.maintenanceScheduledMode &&
    input.maintenanceScheduledStartAt.getTime() <= now.getTime()
  ) {
    return input.maintenanceScheduledMode
  }
  return 'normal'
}

export function requiresControlReauth(
  prev: {
    maintenanceMode: MaintenanceMode
    maintenanceScheduledStartAt: string | null
    maintenanceScheduledMode: ScheduledMaintenanceMode | null
    registrationEnabled: boolean
    aiGlobalPaused: boolean
  },
  next: {
    maintenanceMode: MaintenanceMode
    maintenanceScheduledStartAt?: string | null
    maintenanceScheduledMode?: ScheduledMaintenanceMode | null
    registrationEnabled: boolean
    aiGlobalPaused: boolean
  }
): boolean {
  const enablingMaintenance =
    next.maintenanceMode !== 'normal' && next.maintenanceMode !== prev.maintenanceMode
  const schedulingMaintenance =
    Boolean(next.maintenanceScheduledStartAt) &&
    (next.maintenanceScheduledStartAt !== prev.maintenanceScheduledStartAt ||
      next.maintenanceScheduledMode !== prev.maintenanceScheduledMode)
  const disablingRegistration = !next.registrationEnabled && prev.registrationEnabled
  const pausingAi = next.aiGlobalPaused && !prev.aiGlobalPaused
  return enablingMaintenance || schedulingMaintenance || disablingRegistration || pausingAi
}

export function normalizeWhatsappHref(raw: string | null | undefined): string | null {
  if (!raw) return null
  const digits = raw.replace(/\D/g, '')
  if (digits.length < 8) return null
  const normalized = digits.startsWith('0') ? `62${digits.slice(1)}` : digits
  return `https://wa.me/${normalized}`
}

export const adminWorkspaceStatusFormSchema = z
  .object({
    status: z.enum(['active', 'suspended']),
    suspendedReason: z.string().trim().max(300),
    currentPassword: z.string().max(128)
  })
  .superRefine((value, ctx) => {
    if (value.status === 'suspended' && value.suspendedReason.length < 3) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['suspendedReason'],
        message: 'Tulis alasan penonaktifan minimal 3 karakter.'
      })
    }
    if (value.status === 'suspended' && value.currentPassword.trim().length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['currentPassword'],
        message: 'Masukkan kata sandi akunmu untuk mengonfirmasi penonaktifan.'
      })
    }
  })
