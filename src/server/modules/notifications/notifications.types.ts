import 'server-only'
import type { CursorPage } from '@/shared/api-contract'
import type { NotificationCategory, NotificationSeverity } from '@/shared/enums'
import type { Permission } from '@/shared/permissions'

export type NotificationDto = {
  id: string
  workspaceId: string
  category: NotificationCategory
  severity: NotificationSeverity
  title: string
  body: string
  actionUrl: string | null
  entityType: string | null
  entityId: string | null
  readAt: string | null
  createdAt: string
}

export type NotificationListResultDto = CursorPage<NotificationDto> & {
  unreadCount: number
  version: string
}

export type NotificationPreferencesDto = {
  mutedCategories: NotificationCategory[]
}

export type ListNotificationsQuery = {
  unreadOnly?: boolean
  category?: NotificationCategory
  cursor?: string
  limit?: number
}

export type EmitNotificationInput = {
  workspaceId: string
  recipientUserId?: string | null
  permissionScope?: Permission | null
  category: NotificationCategory
  severity?: NotificationSeverity
  title: string
  body: string
  actionUrl?: string | null
  entityType?: string | null
  entityId?: string | null
}
