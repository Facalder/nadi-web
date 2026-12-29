import 'server-only'
import type { BroadcastKind, BroadcastStatus } from '@/shared/broadcast-schemas'

export type BroadcastRow = {
  id: string
  kind: BroadcastKind
  subject: string
  message: string
  status: BroadcastStatus
  lastErrorCode: string | null
  createdAt: Date
  completedAt: Date | null
}

export type BroadcastBatchRecipient = {
  userId: string
  email: string
}

export type BroadcastBatchResolution = 'sent' | 'retry_smaller' | 'release' | 'failed'
