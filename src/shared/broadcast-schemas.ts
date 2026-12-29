import { z } from 'zod'

export const BROADCAST_KINDS = ['maintenance', 'service_info', 'product_update'] as const
export type BroadcastKind = (typeof BROADCAST_KINDS)[number]

export const BROADCAST_STATUSES = ['sending', 'completed', 'cancelled'] as const
export type BroadcastStatus = (typeof BROADCAST_STATUSES)[number]

export const BROADCAST_DELIVERY_STATUSES = [
  'pending',
  'sending',
  'sent',
  'failed',
  'skipped',
  'cancelled'
] as const
export type BroadcastDeliveryStatus = (typeof BROADCAST_DELIVERY_STATUSES)[number]

export const broadcastContentSchema = z
  .object({
    kind: z.enum(BROADCAST_KINDS),
    subject: z
      .string()
      .trim()
      .min(5, 'Judul minimal 5 karakter')
      .max(120, 'Judul maksimal 120 karakter')
      .regex(/^[^\r\n]*$/, 'Judul harus satu baris'),
    message: z
      .string()
      .trim()
      .min(20, 'Isi email minimal 20 karakter')
      .max(3000, 'Isi email maksimal 3.000 karakter')
  })
  .strict()

export type BroadcastContentInput = z.infer<typeof broadcastContentSchema>

export const broadcastPasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Masukkan kata sandi akunmu untuk melanjutkan').max(128)
})

export const createBroadcastSchema = broadcastContentSchema
  .extend({
    id: z.uuid('ID kiriman tidak valid'),
    currentPassword: broadcastPasswordSchema.shape.currentPassword
  })
  .strict()

export type CreateBroadcastInput = z.infer<typeof createBroadcastSchema>

export const broadcastIdParamSchema = z.object({ broadcastId: z.uuid('ID kiriman tidak valid') })

export type BroadcastDto = {
  id: string
  kind: BroadcastKind
  subject: string
  message: string
  status: BroadcastStatus
  recipientCount: number
  sentCount: number
  failedCount: number
  skippedCount: number
  waitingCount: number
  lastErrorCode: string | null
  createdAt: string
  completedAt: string | null
}

export type BroadcastOverviewDto = {
  audience: Record<BroadcastKind, number>
  items: BroadcastDto[]
}
