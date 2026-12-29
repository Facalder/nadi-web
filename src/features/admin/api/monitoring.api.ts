import { apiClient, unwrapApiResponse } from '@/lib/axios'
import type { ApiResponse, CursorPage } from '@/shared/api-contract'
import { cleanParams } from '@/shared/format'
import { API_ROUTES } from '@/shared/routes'
import type {
  AdminAlertPulseDto,
  IncidentDto,
  ListIncidentsQuery,
  MonitoringOverviewDto,
  MonitoringSystemDto,
  MonitoringTrendsDto,
  TrendDays,
  WatchOutcome
} from '../types'

const BASE = API_ROUTES.ADMIN_MONITORING

export async function fetchMonitoringOverview(
  signal?: AbortSignal
): Promise<MonitoringOverviewDto> {
  const response = await apiClient.get<ApiResponse<MonitoringOverviewDto>>(`${BASE}/overview`, {
    signal
  })
  return unwrapApiResponse(response)
}

export async function fetchMonitoringTrends(
  days: TrendDays,
  signal?: AbortSignal
): Promise<MonitoringTrendsDto> {
  const response = await apiClient.get<ApiResponse<MonitoringTrendsDto>>(`${BASE}/trends`, {
    params: { days },
    signal
  })
  return unwrapApiResponse(response)
}

export async function fetchMonitoringSystem(signal?: AbortSignal): Promise<MonitoringSystemDto> {
  const response = await apiClient.get<ApiResponse<MonitoringSystemDto>>(`${BASE}/system`, {
    signal
  })
  return unwrapApiResponse(response)
}

export async function fetchIncidents(
  params: Partial<ListIncidentsQuery>,
  signal?: AbortSignal
): Promise<CursorPage<IncidentDto>> {
  const response = await apiClient.get<ApiResponse<CursorPage<IncidentDto>>>(`${BASE}/incidents`, {
    params: cleanParams(params),
    signal
  })
  return unwrapApiResponse(response)
}

export async function runMonitoringCheck(): Promise<WatchOutcome> {
  const response = await apiClient.post<ApiResponse<WatchOutcome>>(`${BASE}/run`)
  return unwrapApiResponse(response)
}

export async function markIncidentsSeen(ids: readonly string[]): Promise<AdminAlertPulseDto> {
  const response = await apiClient.post<ApiResponse<AdminAlertPulseDto>>(`${BASE}/incidents/seen`, {
    ids
  })
  return unwrapApiResponse(response)
}

export async function acknowledgeIncident(
  incidentId: string,
  note: string
): Promise<{ id: string; status: 'acknowledged' | 'resolved' }> {
  const response = await apiClient.post<
    ApiResponse<{ id: string; status: 'acknowledged' | 'resolved' }>
  >(`${BASE}/incidents/${incidentId}/acknowledge`, note ? { note } : {})
  return unwrapApiResponse(response)
}
