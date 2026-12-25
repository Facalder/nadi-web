import type { NotificationCategory, NotificationSeverity } from '@/shared/enums'

export type NotificationItem = {
  id: string
  category: NotificationCategory
  severity: NotificationSeverity
  title: string
  body: string
  actionUrl: string | null
  readAt: string | null
  createdAt: string
}

export type NotificationListResult = {
  items: NotificationItem[]
  nextCursor: string | null
  hasMore: boolean
  unreadCount: number
}

export type NotificationPreferences = {
  mutedCategories: NotificationCategory[]
}
