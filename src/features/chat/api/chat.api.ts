import type { AiActionType } from '@/shared/enums'
import { apiClient, unwrapApiResponse } from '@/lib/axios'
import type { ApiResponse } from '@/shared/api-contract'
import type { ChatAttachmentInput } from '@/shared/chat-schemas'
import { API_ROUTES } from '@/shared/routes'
import type {
  ChatCashflowData,
  ChatMessage,
  ChatSalesData,
  ChatThread,
  ChatWorkflow,
  CreateWorkflowPayload,
  SendChatResponse,
  UpdateWorkflowPayload,
  WorkflowRunResult
} from '../types'

const BASE = API_ROUTES.CHAT

export async function fetchChatThreads(signal?: AbortSignal): Promise<ChatThread[]> {
  const response = await apiClient.get<ApiResponse<ChatThread[]>>(`${BASE}/threads`, { signal })
  return unwrapApiResponse(response)
}

export async function fetchThreadMessages(
  threadId: string,
  signal?: AbortSignal
): Promise<ChatMessage[]> {
  const response = await apiClient.get<ApiResponse<ChatMessage[]>>(
    `${BASE}/threads/${threadId}/messages`,
    { signal }
  )
  return unwrapApiResponse(response)
}

export async function sendChatMessageApi(payload: {
  message: string
  threadId?: string
  clientMessageId?: string
  attachments?: ChatAttachmentInput[]
}): Promise<SendChatResponse> {
  const response = await apiClient.post<ApiResponse<SendChatResponse>>(`${BASE}/messages`, payload)
  return unwrapApiResponse(response)
}

export async function fetchChatWorkflows(signal?: AbortSignal): Promise<ChatWorkflow[]> {
  const response = await apiClient.get<ApiResponse<ChatWorkflow[]>>(`${BASE}/workflows`, { signal })
  return unwrapApiResponse(response)
}

export async function createChatWorkflowApi(payload: CreateWorkflowPayload): Promise<ChatWorkflow> {
  const response = await apiClient.post<ApiResponse<ChatWorkflow>>(`${BASE}/workflows`, payload)
  return unwrapApiResponse(response)
}

export async function updateChatWorkflowApi(
  id: string,
  payload: UpdateWorkflowPayload
): Promise<ChatWorkflow> {
  const response = await apiClient.patch<ApiResponse<ChatWorkflow>>(
    `${BASE}/workflows/${id}`,
    payload
  )
  return unwrapApiResponse(response)
}

export async function toggleChatWorkflowApi(id: string, isActive: boolean): Promise<ChatWorkflow> {
  return updateChatWorkflowApi(id, { isActive })
}

export async function runChatWorkflowApi(id: string): Promise<WorkflowRunResult> {
  const response = await apiClient.post<ApiResponse<WorkflowRunResult>>(
    `${BASE}/workflows/${id}/run`
  )
  return unwrapApiResponse(response)
}

export async function deleteChatWorkflowApi(id: string): Promise<{ deleted: true; id: string }> {
  const response = await apiClient.delete<ApiResponse<{ deleted: true; id: string }>>(
    `${BASE}/workflows/${id}`
  )
  return unwrapApiResponse(response)
}

export async function decideChatProposalApi(payload: {
  proposalId: string
  decision: 'approve' | 'reject'
  modifiedPayload?: Record<string, unknown>
}): Promise<{ id: string; status: string; actionType: AiActionType }> {
  const response = await apiClient.post<
    ApiResponse<{ id: string; status: string; actionType: AiActionType }>
  >(`${API_ROUTES.HITL}/proposals/${payload.proposalId}/decide`, {
    decision: payload.decision,
    ...(payload.modifiedPayload ? { modifiedPayload: payload.modifiedPayload } : {})
  })
  return unwrapApiResponse(response)
}

export async function fetchChatSalesChart(
  days: number,
  signal?: AbortSignal
): Promise<ChatSalesData> {
  const response = await apiClient.get<ApiResponse<ChatSalesData>>(
    `${API_ROUTES.DASHBOARD}/insights`,
    { params: { days }, signal }
  )
  return unwrapApiResponse(response)
}

export async function fetchChatCashflowChart(
  period: 'today' | '7d' | '30d',
  signal?: AbortSignal
): Promise<ChatCashflowData> {
  const response = await apiClient.get<ApiResponse<ChatCashflowData>>(
    `${API_ROUTES.POS}/cashflow/breakdown`,
    { params: { period }, signal }
  )
  return unwrapApiResponse(response)
}
