import 'server-only'
import { z } from 'zod'
import { CALENDAR_EVENT_CATEGORIES, CUSTOMER_SEGMENTS } from '@/shared/enums'
import { RECORD_CHANGE_ENTITIES } from '@/shared/record-change'

const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

export const recordChangesSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  discountValue: z.number().int().min(1).max(100).optional(),
  isActive: z.boolean().optional(),
  endDate: isoDateSchema.optional(),
  contactName: z.string().trim().max(80).optional(),
  leadTimeDays: z.number().int().min(1).max(30).optional(),
  notes: z.string().trim().max(240).optional(),
  address: z.string().trim().max(240).optional(),
  segmentTag: z.enum(CUSTOMER_SEGMENTS).optional(),
  eventDate: isoDateSchema.optional(),
  eventCategory: z.enum(CALENDAR_EVENT_CATEGORIES).optional()
})

export type RecordChanges = z.infer<typeof recordChangesSchema>

export const recordChangeActionSchema = z.object({
  kind: z.literal('change_record'),
  entity: z.enum(RECORD_CHANGE_ENTITIES),
  operation: z.enum(['update', 'delete']),
  target: z.string().trim().min(2).max(120),
  changes: recordChangesSchema.optional()
})
