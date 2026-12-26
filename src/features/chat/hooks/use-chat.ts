'use client'

import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { broadcastNotificationSync } from '@/lib/api-feedback'
import { invalidateAfterDecision } from '@/lib/proposal-invalidation'
import { toast } from '@/lib/toast'
import {
  createChatWorkflowApi,
  decideChatProposalApi,
  deleteChatWorkflowApi,
  fetchChatThreads,
  fetchChatWorkflows,
  fetchThreadMessages,
  runChatWorkflowApi,
  sendChatMessageApi,
  toggleChatWorkflowApi,
  updateChatWorkflowApi
} from '../api/chat.api'
import type { ChatMessage, ChatThread, SendChatResponse, UpdateWorkflowPayload } from '../types'

export const chatQueryKeys = {
  all: ['chat'] as const,
  threads: () => [...chatQueryKeys.all, 'threads'] as const,
  messages: (threadId: string) => [...chatQueryKeys.all, 'messages', threadId] as const,
  workflows: () => [...chatQueryKeys.all, 'workflows'] as const
}

const SUPPRESS = { suppressGlobalErrorToast: true } as const

export function useChatThreadsQuery(enabled: boolean) {
  return useQuery({
    queryKey: chatQueryKeys.threads(),
    queryFn: ({ signal }) => fetchChatThreads(signal),
    enabled,
    meta: SUPPRESS
  })
}

export function useThreadMessagesQuery(threadId: string | null) {
  return useQuery({
    queryKey: chatQueryKeys.messages(threadId ?? 'none'),
    queryFn: ({ signal }) => fetchThreadMessages(threadId!, signal),
    enabled: Boolean(threadId),
    meta: SUPPRESS
  })
}

export function useChatWorkflowsQuery(enabled: boolean) {
  return useQuery({
    queryKey: chatQueryKeys.workflows(),
    queryFn: ({ signal }) => fetchChatWorkflows(signal),
    enabled,
    meta: SUPPRESS
  })
}

function writeChatTurn(queryClient: QueryClient, result: SendChatResponse): void {
  queryClient.setQueryData<ChatThread[]>(chatQueryKeys.threads(), (previous) => [
    result.thread,
    ...(previous ?? []).filter((thread) => thread.id !== result.thread.id)
  ])
  const added = [result.userMessage, result.assistantMessage]
  queryClient.setQueryData<ChatMessage[]>(chatQueryKeys.messages(result.thread.id), (previous) => [
    ...(previous ?? []).filter((message) => !added.some((item) => item.id === message.id)),
    ...added
  ])
}

export function useSendChatMessageMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: sendChatMessageApi,
    meta: SUPPRESS,
    onSuccess: (result) => {
      writeChatTurn(queryClient, result)
      if (!result.assistantMessage.proposal) return
      void queryClient.invalidateQueries({ queryKey: ['approvals'] })
      void queryClient.invalidateQueries({ queryKey: ['overview'] })
    }
  })
}

export function useDecideChatProposalMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: decideChatProposalApi,
    onSuccess: (_data, vars) => {
      toast.success(
        vars.decision === 'approve' ? 'Saran disetujui dan dijalankan.' : 'Saran ditolak.'
      )
    },
    onSettled: (data) => {
      broadcastNotificationSync()
      return invalidateAfterDecision(queryClient, data?.actionType)
    }
  })
}

export function useWorkflowMutations() {
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: chatQueryKeys.workflows() })
  return {
    create: useMutation({
      mutationFn: createChatWorkflowApi,
      onSuccess: async () => {
        toast.success('Alur kerja otomatis dibuat dan aktif.')
        await refresh()
      }
    }),
    toggle: useMutation({
      mutationFn: (vars: { id: string; isActive: boolean }) =>
        toggleChatWorkflowApi(vars.id, vars.isActive),
      onSuccess: async (wf) => {
        toast.success(wf.isActive ? 'Alur kerja diaktifkan.' : 'Alur kerja dijeda.')
        await refresh()
      }
    }),
    update: useMutation({
      mutationFn: (vars: { id: string; payload: UpdateWorkflowPayload }) =>
        updateChatWorkflowApi(vars.id, vars.payload),
      onSuccess: async () => {
        toast.success('Perubahan alur kerja tersimpan.')
        await refresh()
      }
    }),
    runNow: useMutation({
      mutationFn: runChatWorkflowApi,
      onSuccess: async (res) => {
        toast.success(`Berhasil dijalankan: ${res.summary.slice(0, 100)}`)
        await Promise.all([
          refresh(),
          queryClient.invalidateQueries({ queryKey: ['notifications'] })
        ])
      }
    }),
    remove: useMutation({
      mutationFn: deleteChatWorkflowApi,
      onSuccess: async () => {
        toast.success('Alur kerja dipindahkan ke Tempat Sampah.')
        await refresh()
      }
    })
  }
}
