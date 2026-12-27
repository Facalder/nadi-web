import 'server-only'
import type {
  LlmGenerateTextInput,
  LlmGenerateTextOutput,
  LlmWebSearchResult
} from '@/server/llm/types'
import type {
  ChatAttachmentInput,
  ChatWorkflowActionValue,
  ChatWorkflowTriggerValue,
  WorkflowActionConfig,
  WorkflowConditionConfig
} from '@/shared/chat-schemas'
import type { AiActionType, AiProposalStatus } from '@/shared/enums'

export type ChatTraceStep = {
  title: string
  status: 'done' | 'error'
}

export type ChatProposalCardDto = {
  id: string
  actionType: AiActionType
  status: AiProposalStatus
  title: string
  rationaleSummary: string
  estimatedImpactIdr: number
  proposedPayload: Record<string, unknown>
}

export type ChatThreadDto = {
  id: string
  title: string
  updatedAt: string
  createdAt: string
}

export type ChatMessageStatus = 'processing' | 'complete' | 'failed'

export type ChatMessageDto = {
  id: string
  threadId: string
  role: 'user' | 'assistant'
  status: ChatMessageStatus
  content: string
  proposal: ChatProposalCardDto | null
  workflowId: string | null
  traces: ChatTraceStep[]
  followups: string[]
  createdAt: string
}

export type ChatWorkflowDto = {
  id: string
  name: string
  description: string
  triggerType: ChatWorkflowTriggerValue
  actionType: ChatWorkflowActionValue
  condition: WorkflowConditionConfig
  actionConfig: WorkflowActionConfig
  isActive: boolean
  lastRunAt: string | null
  createdAt: string
}

export type WorkflowRunResultDto = {
  workflowId: string
  workflowName: string
  summary: string
  executedAt: string
  outputChannel: WorkflowActionConfig['outputChannel']
  notificationId: string | null
}

export type SendChatMessageInput = {
  message: string
  threadId?: string
  clientMessageId?: string
  attachments?: ChatAttachmentInput[]
}

export type SendChatMessageResultDto = {
  thread: ChatThreadDto
  userMessage: ChatMessageDto
  assistantMessage: ChatMessageDto
  suggestedWorkflow: CreateWorkflowInput | null
}

export type CreateWorkflowInput = {
  name: string
  description: string
  triggerType: ChatWorkflowTriggerValue
  actionType: ChatWorkflowActionValue
  condition?: WorkflowConditionConfig
  actionConfig?: WorkflowActionConfig
}

export type UpdateWorkflowInput = Partial<CreateWorkflowInput> & {
  isActive?: boolean
}

export type ChatServiceDeps = {
  generateLlm?: (
    input: LlmGenerateTextInput,
    envOverrides?: Record<string, unknown>
  ) => Promise<LlmGenerateTextOutput>
  searchWeb?: (
    query: string,
    envOverrides?: Record<string, unknown>
  ) => Promise<LlmWebSearchResult[]>
}
