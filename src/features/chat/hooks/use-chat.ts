'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { broadcastNotificationSync } from '@/lib/api-feedback'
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
import type { UpdateWorkflowPayload } from '../types'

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

export function useSendChatMessageMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: sendChatMessageApi,
    meta: SUPPRESS,
    onSuccess: async (result) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: chatQueryKeys.threads() }),
        queryClient.invalidateQueries({ queryKey: chatQueryKeys.messages(result.thread.id) }),
        queryClient.invalidateQueries({ queryKey: chatQueryKeys.workflows() }),
        queryClient.invalidateQueries({ queryKey: ['approvals'] }),
        queryClient.invalidateQueries({ queryKey: ['overview'] })
      ])
    }
  })
}

export function useDecideChatProposalMutation(threadId: string | null) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: decideChatProposalApi,
    onSuccess: async (_data, vars) => {
      toast.success(
        vars.decision === 'approve' ? 'Saran disetujui dan dijalankan.' : 'Saran ditolak.'
      )
      broadcastNotificationSync()
      await Promise.all([
        ...(threadId
          ? [queryClient.invalidateQueries({ queryKey: chatQueryKeys.messages(threadId) })]
          : []),
        queryClient.invalidateQueries({ queryKey: ['approvals'] }),
        queryClient.invalidateQueries({ queryKey: ['notifications'] }),
        queryClient.invalidateQueries({ queryKey: ['overview'] }),
        queryClient.invalidateQueries({ queryKey: ['catalog'] }),
        queryClient.invalidateQueries({ queryKey: ['pos'] }),
        queryClient.invalidateQueries({ queryKey: ['customers'] }),
        queryClient.invalidateQueries({ queryKey: ['finance'] }),
        queryClient.invalidateQueries({ queryKey: ['team'] }),
        queryClient.invalidateQueries({ queryKey: ['planning'] })
      ])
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
