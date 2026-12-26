import type { NotificationCategory, NotificationSeverity } from '@/shared/enums'
import type {
  NotificationEmailStatus,
  NotificationEventKey,
  NotificationSourceModule
} from '@/shared/media-notification-schemas'

export type NotificationItem = {
  id: string
  category: NotificationCategory
  severity: NotificationSeverity
  eventKey: NotificationEventKey
  sourceModule: NotificationSourceModule
  emailStatus: NotificationEmailStatus
  title: string
  body: string
  actionUrl: string | null
  readAt: string | null
  createdAt: string
}

export type NotificationListFilters = {
  unreadOnly?: boolean
  category?: NotificationCategory
  severity?: NotificationSeverity
  q?: string
  cursor?: string
  limit?: number
}

export type NotificationListResult = {
  items: NotificationItem[]
  nextCursor: string | null
  hasMore: boolean
  unreadCount: number
  version?: string
}

export type NotificationPreferences = {
  mutedCategories: NotificationCategory[]
}
