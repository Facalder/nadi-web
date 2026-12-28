import type {
  ChatAttachmentInput,
  ChatWorkflowActionValue,
  ChatWorkflowTriggerValue,
  WorkflowActionConfig,
  WorkflowConditionConfig
} from '@/shared/chat-schemas'
import type { AiActionType, AiProposalStatus } from '@/shared/enums'

export type ChatAttachmentDraft = ChatAttachmentInput & {
  id: string
  summary: string
}

export type ChatTraceStep = {
  title: string
  status: 'done' | 'error'
}

export type ChatProposalCard = {
  id: string
  actionType: AiActionType
  status: AiProposalStatus
  title: string
  rationaleSummary: string
  estimatedImpactIdr: number
  proposedPayload: Record<string, unknown>
}

export type ChatThread = {
  id: string
  title: string
  updatedAt: string
  createdAt: string
}

export type ChatMessageStatus = 'processing' | 'complete' | 'failed'

export type ChatMessage = {
  id: string
  threadId: string
  role: 'user' | 'assistant'
  status: ChatMessageStatus
  content: string
  proposal: ChatProposalCard | null
  workflowId: string | null
  traces: ChatTraceStep[]
  followups: string[]
  createdAt: string
}

export type ChatWorkflow = {
  id: string
  name: string
  description: string
  triggerType: ChatWorkflowTriggerValue
  condition: WorkflowConditionConfig
  actionType: ChatWorkflowActionValue
  actionConfig: WorkflowActionConfig
  isActive: boolean
  lastRunAt: string | null
  createdAt: string
}

export type WorkflowRunResult = {
  workflowId: string
  workflowName: string
  summary: string
  executedAt: string
  outputChannel: WorkflowActionConfig['outputChannel']
  notificationId: string | null
}

export type SendChatResponse = {
  thread: ChatThread
  userMessage: ChatMessage
  assistantMessage: ChatMessage
  suggestedWorkflow: CreateWorkflowPayload | null
}

export type CreateWorkflowPayload = {
  name: string
  description: string
  triggerType: ChatWorkflowTriggerValue
  actionType: ChatWorkflowActionValue
  condition?: WorkflowConditionConfig
  actionConfig?: WorkflowActionConfig
}

export type UpdateWorkflowPayload = Partial<CreateWorkflowPayload> & {
  isActive?: boolean
}

export type ChatChartKind = 'sales' | 'menus' | 'hours' | 'expense' | 'payment' | 'flow'

export type ChatSalesData = {
  daily: Array<{ date: string; revenueIdr: number; units: number }>
  topMenus: Array<{ productId: string; name: string; units: number; revenueIdr: number }>
  hourly: Array<{ weekday: number; hour: number; transactions: number }>
  activeDays: number[]
}

export type ChatCashflowData = {
  granularity: 'day' | 'month'
  flow: Array<{ date: string; inflowIdr: number; outflowIdr: number }>
  expenseByCategory: Array<{ category: string; amountIdr: number }>
  salesByPaymentMethod: Array<{ paymentMethod: string; amountIdr: number; transactions: number }>
}
