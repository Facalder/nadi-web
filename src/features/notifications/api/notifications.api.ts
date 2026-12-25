import { apiClient, unwrapApiResponse } from '@/lib/axios'
import type { ApiResponse } from '@/shared/api-contract'
import { API_ROUTES } from '@/shared/routes'
import type { NotificationListResult, NotificationPreferences } from '../types'

const PREFERENCES_PATH = `${API_ROUTES.NOTIFICATIONS}/preferences`

export async function fetchNotifications(signal?: AbortSignal): Promise<NotificationListResult> {
  const response = await apiClient.get<ApiResponse<NotificationListResult>>(
    API_ROUTES.NOTIFICATIONS,
    { params: { limit: 20 }, signal }
  )
  return unwrapApiResponse(response)
}

export async function markNotificationRead(id: string): Promise<void> {
  await apiClient.patch(`${API_ROUTES.NOTIFICATIONS}/${id}/read`, {})
}

export async function markAllNotificationsRead(): Promise<void> {
  await apiClient.post(`${API_ROUTES.NOTIFICATIONS}/read-all`, {})
}

export async function fetchNotificationPreferences(
  signal?: AbortSignal
): Promise<NotificationPreferences> {
  const response = await apiClient.get<ApiResponse<NotificationPreferences>>(PREFERENCES_PATH, {
    signal
  })
  return unwrapApiResponse(response)
}

export async function updateNotificationPreferences(
  payload: NotificationPreferences
): Promise<NotificationPreferences> {
  const response = await apiClient.put<ApiResponse<NotificationPreferences>>(
    PREFERENCES_PATH,
    payload
  )
  return unwrapApiResponse(response)
}
