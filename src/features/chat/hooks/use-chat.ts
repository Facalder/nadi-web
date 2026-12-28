'use client'

import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { broadcastNotificationSync } from '@/lib/api-feedback'
import { invalidateAfterDecision } from '@/lib/proposal-invalidation'
import { toast } from '@/lib/toast'
import {
  createChatWorkflowApi,
  decideChatProposalApi,
  deleteChatWorkflowApi,
  fetchChatCashflowChart,
  fetchChatSalesChart,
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
    refetchInterval: (query) =>
      query.state.data?.some((message) => message.status === 'processing') ? 1_500 : false,
    refetchIntervalInBackground: false,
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
    onSettled: () => {
      broadcastNotificationSync()
      return invalidateAfterDecision(queryClient)
    }
  })
}

export function useWorkflowMutations() {
  const queryClient = useQueryClient()
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: chatQueryKeys.workflows() })
  }
  return {
    create: useMutation({
      mutationFn: createChatWorkflowApi,
      onSuccess: () => {
        toast.success('Alur kerja otomatis dibuat dan aktif.')
        refresh()
      }
    }),
    toggle: useMutation({
      mutationFn: (vars: { id: string; isActive: boolean }) =>
        toggleChatWorkflowApi(vars.id, vars.isActive),
      onSuccess: (wf) => {
        toast.success(wf.isActive ? 'Alur kerja diaktifkan.' : 'Alur kerja dijeda.')
        refresh()
      }
    }),
    update: useMutation({
      mutationFn: (vars: { id: string; payload: UpdateWorkflowPayload }) =>
        updateChatWorkflowApi(vars.id, vars.payload),
      onSuccess: () => {
        toast.success('Perubahan alur kerja tersimpan.')
        refresh()
      }
    }),
    runNow: useMutation({
      mutationFn: runChatWorkflowApi,
      onSuccess: (res) => {
        toast.success(`Berhasil dijalankan: ${res.summary.slice(0, 100)}`)
        broadcastNotificationSync()
        void invalidateAfterDecision(queryClient)
      }
    }),
    remove: useMutation({
      mutationFn: deleteChatWorkflowApi,
      onSuccess: () => {
        toast.success('Alur kerja dipindahkan ke Tempat Sampah.')
        refresh()
      }
    })
  }
}

export function useChatSalesChartQuery(days: number, enabled: boolean) {
  return useQuery({
    queryKey: [...chatQueryKeys.all, 'chart', 'sales', days],
    queryFn: ({ signal }) => fetchChatSalesChart(days, signal),
    enabled,
    staleTime: 60_000,
    meta: SUPPRESS
  })
}

export function useChatCashflowChartQuery(period: 'today' | '7d' | '30d', enabled: boolean) {
  return useQuery({
    queryKey: [...chatQueryKeys.all, 'chart', 'cashflow', period],
    queryFn: ({ signal }) => fetchChatCashflowChart(period, signal),
    enabled,
    staleTime: 60_000,
    meta: SUPPRESS
  })
}
