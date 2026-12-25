import { z } from 'zod'
import { MEDIA_ASSET_CATEGORIES, NOTIFICATION_CATEGORIES, NOTIFICATION_SEVERITIES } from './enums'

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
