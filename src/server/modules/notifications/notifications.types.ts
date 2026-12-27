import 'server-only'
import type { CursorPage } from '@/shared/api-contract'
import type { NotificationCategory, NotificationSeverity } from '@/shared/enums'
import type {
  NotificationEmailStatus,
  NotificationEventKey,
  NotificationSourceModule
} from '@/shared/media-notification-schemas'
import type { Permission } from '@/shared/permissions'

export type NotificationDto = {
  id: string
  workspaceId: string
  category: NotificationCategory
  severity: NotificationSeverity
  eventKey: NotificationEventKey
  sourceModule: NotificationSourceModule
  emailStatus: NotificationEmailStatus
  title: string
  body: string
  actionUrl: string | null
  entityType: string | null
  entityId: string | null
  readAt: string | null
  requiresAction: boolean
  createdAt: string
}

export type NotificationListResultDto = CursorPage<NotificationDto> & {
  unreadCount: number
}

export type NotificationPulseDto = {
  unreadCount: number
  latestId: string | null
}

export type NotificationPreferencesDto = {
  mutedCategories: NotificationCategory[]
}

export type ListNotificationsQuery = {
  unreadOnly?: boolean
  category?: NotificationCategory
  severity?: NotificationSeverity
  sourceModule?: NotificationSourceModule
  eventKey?: NotificationEventKey
  q?: string
  cursor?: string
  limit?: number
}

export type EmitNotificationInput = {
  workspaceId: string
  recipientUserId?: string | null
  permissionScope?: Permission | null
  category: NotificationCategory
  severity?: NotificationSeverity
  eventKey?: NotificationEventKey
  sourceModule?: NotificationSourceModule
  dedupKey?: string | null
  dedupWindowMs?: number
  requestId?: string | null
  emailStatus?: NotificationEmailStatus
  title: string
  body: string
  actionUrl?: string | null
  entityType?: string | null
  entityId?: string | null
}

export type NotificationEvent =
  | {
      eventKey: 'pos.kitchen_order_created'
      workspaceId: string
      txId: string
      receiptNo: string
      kitchenItemCount: number
      requestId?: string | null
    }
  | {
      eventKey: 'stock.low_threshold_reached'
      workspaceId: string
      txId: string
      receiptNo: string
      requestId?: string | null
    }
  | {
      eventKey: 'hitl.auto_orders_created'
      workspaceId: string
      runId: string
      autoOrders: number
      requestId?: string | null
    }
  | {
      eventKey: 'hitl.insight_recorded'
      workspaceId: string
      runId: string
      severity: NotificationSeverity
      title: string
      summaryText: string
      requestId?: string | null
    }
  | {
      eventKey: 'hitl.proposals_pending'
      workspaceId: string
      runId: string
      pendingCount: number
      previewTitles: readonly string[]
      firstProposal?: {
        title: string
        actionTypeLabel: string
        riskTier: 1 | 2
        rationaleSummary: string
        estimatedImpactIdr: number
      }
      emailOwner?: boolean
      now?: Date
      requestId?: string | null
    }
  | {
      eventKey: 'import.completed'
      workspaceId: string
      importId: string
      filename: string
      status: 'validated' | 'failed'
      totalRows: number
      failedRows: number
      requestId?: string | null
    }
  | {
      eventKey: 'governance.kill_switch_activated'
      workspaceId: string
      actorName: string
      reason: string
      haltedProposalsCount: number
      requestId?: string | null
    }
  | {
      eventKey: 'governance.kill_switch_resumed'
      workspaceId: string
      actorName: string
      requestId?: string | null
    }
  | {
      eventKey: 'member.access_updated'
      workspaceId: string
      memberId: string
      recipientUserId: string
      summary: string
      requestId?: string | null
    }
  | {
      eventKey: 'member.password_reset'
      workspaceId: string
      memberId: string
      recipientUserId: string
      requestId?: string | null
    }
  | {
      eventKey: 'member.removed'
      workspaceId: string
      memberId: string
      memberName: string
      requestId?: string | null
    }
