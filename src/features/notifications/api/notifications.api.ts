import { apiClient, unwrapApiResponse } from '@/lib/axios'
import type { ApiResponse } from '@/shared/api-contract'
import { API_ROUTES } from '@/shared/routes'
import type {
  NotificationListFilters,
  NotificationListResult,
  NotificationPreferences,
  NotificationPulse
} from '../types'

const PREFERENCES_PATH = `${API_ROUTES.NOTIFICATIONS}/preferences`

const PULSE_PATH = `${API_ROUTES.NOTIFICATIONS}/pulse`

export function normalizeNotificationFilters(
  filters?: NotificationListFilters
): Record<string, string | number> {
  const params: Record<string, string | number> = {
    limit: filters?.limit ?? 20
  }
  if (filters?.unreadOnly) params.unreadOnly = 'true'
  if (filters?.category) params.category = filters.category
  if (filters?.severity) params.severity = filters.severity
  const q = filters?.q?.trim()
  if (q) params.q = q
  if (filters?.cursor) params.cursor = filters.cursor
  return params
}

export async function fetchNotifications(
  filters?: NotificationListFilters,
  signal?: AbortSignal
): Promise<NotificationListResult> {
  const response = await apiClient.get<ApiResponse<NotificationListResult>>(
    API_ROUTES.NOTIFICATIONS,
    { params: normalizeNotificationFilters(filters), signal }
  )
  return unwrapApiResponse(response)
}

export async function fetchNotificationPulse(signal?: AbortSignal): Promise<NotificationPulse> {
  const response = await apiClient.get<ApiResponse<NotificationPulse>>(PULSE_PATH, { signal })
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
