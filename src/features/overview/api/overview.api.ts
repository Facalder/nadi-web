import { apiClient, unwrapApiResponse } from '@/lib/axios'
import type { ApiResponse, CursorPage } from '@/shared/api-contract'
import { API_ROUTES } from '@/shared/routes'
import type {
  OverviewExecutedProposal,
  OverviewInsight,
  OverviewLowStockProduct,
  OverviewProposal,
  OverviewPurchasePlan,
  SalesInsight,
  SalesInsightParams,
  TodaySummary
} from '../types'

export async function fetchSalesInsights(
  params: SalesInsightParams,
  signal?: AbortSignal
): Promise<SalesInsight> {
  const response = await apiClient.get<ApiResponse<SalesInsight>>(
    `${API_ROUTES.DASHBOARD}/insights`,
    { params, signal }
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
    { params: { activeOnly: true, lowStockOnly: true, limit: 20 }, signal }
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

export async function fetchExecutedOverviewProposals(
  signal?: AbortSignal
): Promise<CursorPage<OverviewExecutedProposal>> {
  const response = await apiClient.get<ApiResponse<CursorPage<OverviewExecutedProposal>>>(
    `${API_ROUTES.HITL}/proposals`,
    { params: { status: 'executed', limit: 30 }, signal }
  )
  return unwrapApiResponse(response)
}

export async function fetchOverviewPurchasePlan(
  signal?: AbortSignal
): Promise<OverviewPurchasePlan> {
  const response = await apiClient.get<ApiResponse<OverviewPurchasePlan>>(
    `${API_ROUTES.FORECAST}/plan`,
    { signal }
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
