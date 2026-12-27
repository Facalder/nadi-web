import { z } from 'zod'
import { MEDIA_ASSET_CATEGORIES, NOTIFICATION_CATEGORIES, NOTIFICATION_SEVERITIES } from './enums'

export const NOTIFICATION_SOURCE_MODULES = [
  'pos',
  'hitl',
  'imports',
  'governance',
  'members',
  'trash',
  'workspace',
  'system'
] as const
export type NotificationSourceModule = (typeof NOTIFICATION_SOURCE_MODULES)[number]

export const NOTIFICATION_EMAIL_STATUSES = ['none', 'sent', 'failed', 'muted'] as const
export type NotificationEmailStatus = (typeof NOTIFICATION_EMAIL_STATUSES)[number]

export const NOTIFICATION_EVENT_KEYS = [
  'pos.kitchen_order_created',
  'stock.low_threshold_reached',
  'pos.shift_variance_detected',
  'hitl.auto_orders_created',
  'hitl.proposals_pending',
  'hitl.insight_recorded',
  'import.completed',
  'governance.kill_switch_activated',
  'governance.kill_switch_resumed',
  'member.access_updated',
  'member.password_reset',
  'member.removed',
  'legacy'
] as const
export type NotificationEventKey = (typeof NOTIFICATION_EVENT_KEYS)[number]

export const mediaCategorySchema = z.enum(MEDIA_ASSET_CATEGORIES)

export const listMediaQuerySchema = z.object({
  category: mediaCategorySchema.optional(),
  q: z.string().trim().max(120).optional(),
  cursor: z.string().trim().min(1).max(200).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional()
})

export const mediaIdParamSchema = z.object({
  id: z.string().uuid()
})

export const listNotificationsQuerySchema = z.object({
  unreadOnly: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  category: z.enum(NOTIFICATION_CATEGORIES).optional(),
  severity: z.enum(NOTIFICATION_SEVERITIES).optional(),
  sourceModule: z.enum(NOTIFICATION_SOURCE_MODULES).optional(),
  eventKey: z.enum(NOTIFICATION_EVENT_KEYS).optional(),
  q: z.string().trim().max(120).optional(),
  cursor: z.string().trim().min(1).max(200).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional()
})

export const notificationIdParamSchema = z.object({
  id: z.string().uuid()
})

export const notificationSeveritySchema = z.enum(NOTIFICATION_SEVERITIES)

export const updateNotificationPreferencesSchema = z
  .object({
    mutedCategories: z.array(z.enum(NOTIFICATION_CATEGORIES)).max(NOTIFICATION_CATEGORIES.length)
  })
  .strict()

export function isSafeInternalActionUrl(url: string | null | undefined): url is string {
  if (!url) return false
  return url.startsWith('/') && !url.startsWith('//') && !url.includes('\\')
}
