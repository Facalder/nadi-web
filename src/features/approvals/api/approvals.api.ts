import { apiClient, unwrapApiResponse } from '@/lib/axios'
import type { ApiResponse, CursorPage } from '@/shared/api-contract'
import { cleanParams } from '@/shared/format'
import { API_ROUTES } from '@/shared/routes'
import type {
  AgentRunItem,
  DecideProposalPayload,
  InsightItem,
  MessageSimulationItem,
  ProposalItem,
  ScanSummaryResult
} from '../types'

const BASE = API_ROUTES.HITL

export async function fetchProposals(
  params: { riskTier?: number; status?: string; cursor?: string; limit?: number },
  signal?: AbortSignal
): Promise<CursorPage<ProposalItem>> {
  const response = await apiClient.get<ApiResponse<CursorPage<ProposalItem>>>(`${BASE}/proposals`, {
    params: cleanParams(params),
    signal
  })
  return unwrapApiResponse(response)
}

export async function fetchInsights(
  params: { unacknowledgedOnly?: boolean; cursor?: string; limit?: number },
  signal?: AbortSignal
): Promise<CursorPage<InsightItem>> {
  const response = await apiClient.get<ApiResponse<CursorPage<InsightItem>>>(`${BASE}/insights`, {
    params: cleanParams(params),
    signal
  })
  return unwrapApiResponse(response)
}

export async function fetchAgentRuns(
  params: { cursor?: string; limit?: number },
  signal?: AbortSignal
): Promise<CursorPage<AgentRunItem>> {
  const response = await apiClient.get<ApiResponse<CursorPage<AgentRunItem>>>(`${BASE}/runs`, {
    params: cleanParams(params),
    signal
  })
  return unwrapApiResponse(response)
}

export async function fetchSimulations(
  params: { cursor?: string; limit?: number },
  signal?: AbortSignal
): Promise<CursorPage<MessageSimulationItem>> {
  const response = await apiClient.get<ApiResponse<CursorPage<MessageSimulationItem>>>(
    `${BASE}/simulations`,
    { params: cleanParams(params), signal }
  )
  return unwrapApiResponse(response)
}

export async function openSimulation(simulationId: string): Promise<MessageSimulationItem> {
  const response = await apiClient.post<ApiResponse<MessageSimulationItem>>(
    `${BASE}/simulations/${simulationId}/open`,
    {}
  )
  return unwrapApiResponse(response)
}

export async function decideProposal(payload: DecideProposalPayload): Promise<ProposalItem> {
  const response = await apiClient.post<ApiResponse<ProposalItem>>(
    `${BASE}/proposals/${payload.proposalId}/decide`,
    {
      decision: payload.decision,
      ...(payload.decisionNote ? { decisionNote: payload.decisionNote } : {}),
      ...(payload.modifiedPayload ? { modifiedPayload: payload.modifiedPayload } : {})
    }
  )
  return unwrapApiResponse(response)
}

export async function acknowledgeInsight(insightId: string): Promise<InsightItem> {
  const response = await apiClient.post<ApiResponse<InsightItem>>(
    `${BASE}/insights/${insightId}/acknowledge`,
    {}
  )
  return unwrapApiResponse(response)
}

export async function triggerManualScan(): Promise<ScanSummaryResult> {
  const response = await apiClient.post<ApiResponse<ScanSummaryResult>>(`${BASE}/scan`, {
    triggerType: 'manual'
  })
  return unwrapApiResponse(response)
}

export async function triggerInitialScan(): Promise<ScanSummaryResult> {
  const response = await apiClient.post<ApiResponse<ScanSummaryResult>>(`${BASE}/scan`, {
    triggerType: 'scheduled_daily',
    force: false
  })
  return unwrapApiResponse(response)
}
