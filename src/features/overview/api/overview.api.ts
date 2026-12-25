import { apiClient, unwrapApiResponse } from '@/lib/axios'
import type { ApiResponse, CursorPage } from '@/shared/api-contract'
import { API_ROUTES } from '@/shared/routes'
import type {
  OverviewInsight,
  OverviewLowStockProduct,
  OverviewProposal,
  RollupEntry,
  TodaySummary
} from '../types'

export async function fetchOverviewRollups(
  days: number,
  signal?: AbortSignal
): Promise<RollupEntry[]> {
  const response = await apiClient.get<ApiResponse<RollupEntry[]>>(
    `${API_ROUTES.FORECAST}/rollups`,
    { params: { days }, signal }
  )
  return unwrapApiResponse(response)
}

export async function fetchTodaySummary(signal?: AbortSignal): Promise<TodaySummary> {
  const response = await apiClient.get<ApiResponse<TodaySummary>>(`${API_ROUTES.DASHBOARD}/today`, {
    signal
  })
  return unwrapApiResponse(response)
}

export async function fetchOverviewProducts(
  signal?: AbortSignal
): Promise<CursorPage<OverviewLowStockProduct>> {
  const response = await apiClient.get<ApiResponse<CursorPage<OverviewLowStockProduct>>>(
    `${API_ROUTES.CATALOG}/products`,
    { params: { activeOnly: true, limit: 100 }, signal }
  )
  return unwrapApiResponse(response)
}

export async function fetchPendingOverviewProposals(
  signal?: AbortSignal
): Promise<CursorPage<OverviewProposal>> {
  const response = await apiClient.get<ApiResponse<CursorPage<OverviewProposal>>>(
    `${API_ROUTES.HITL}/proposals`,
    { params: { status: 'pending_approval', limit: 5 }, signal }
  )
  return unwrapApiResponse(response)
}

export async function fetchUnreadOverviewInsights(
  signal?: AbortSignal
): Promise<CursorPage<OverviewInsight>> {
  const response = await apiClient.get<ApiResponse<CursorPage<OverviewInsight>>>(
    `${API_ROUTES.HITL}/insights`,
    { params: { unacknowledgedOnly: true, limit: 5 }, signal }
  )
  return unwrapApiResponse(response)
}
