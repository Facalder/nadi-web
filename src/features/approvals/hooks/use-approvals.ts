'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/lib/toast'
import { broadcastNotificationSync } from '@/lib/api-feedback'
import { invalidateAfterDecision } from '@/lib/proposal-invalidation'
import {
  acknowledgeInsight,
  decideProposal,
  fetchAgentRuns,
  fetchInsights,
  fetchProposals,
  fetchSimulations,
  openSimulation,
  triggerManualScan
} from '../api/approvals.api'

export const approvalsQueryKeys = {
  all: ['approvals'] as const,
  proposals: (params: { riskTier?: number; status?: string; cursor?: string }) =>
    [...approvalsQueryKeys.all, 'proposals', params] as const,
  insights: (params: { unacknowledgedOnly?: boolean; cursor?: string }) =>
    [...approvalsQueryKeys.all, 'insights', params] as const,
  runs: (cursor?: string) => [...approvalsQueryKeys.all, 'runs', cursor] as const,
  simulations: (cursor?: string) => [...approvalsQueryKeys.all, 'simulations', cursor] as const
}

function invalidateApprovalViews(queryClient: ReturnType<typeof useQueryClient>) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: approvalsQueryKeys.all }),
    queryClient.invalidateQueries({ queryKey: ['overview'] }),
    queryClient.invalidateQueries({ queryKey: ['catalog'] }),
    queryClient.invalidateQueries({ queryKey: ['pos'] }),
    queryClient.invalidateQueries({ queryKey: ['notifications'] })
  ])
}

const SUPPRESS_TOAST = { suppressGlobalErrorToast: true } as const

export function useProposalsQuery(
  params: {
    riskTier?: number
    status?: string
    cursor?: string
    limit?: number
  },
  enabled = true
) {
  return useQuery({
    queryKey: approvalsQueryKeys.proposals(params),
    queryFn: ({ signal }) => fetchProposals(params, signal),
    enabled,
    meta: SUPPRESS_TOAST
  })
}

export function useInsightsQuery(params: {
  unacknowledgedOnly?: boolean
  cursor?: string
  limit?: number
}) {
  return useQuery({
    queryKey: approvalsQueryKeys.insights(params),
    queryFn: ({ signal }) => fetchInsights(params, signal),
    meta: SUPPRESS_TOAST
  })
}

export function useAgentRunsQuery(cursor?: string) {
  return useQuery({
    queryKey: approvalsQueryKeys.runs(cursor),
    queryFn: ({ signal }) => fetchAgentRuns({ cursor, limit: 20 }, signal),
    meta: SUPPRESS_TOAST
  })
}

export function useSimulationsQuery(cursor?: string) {
  return useQuery({
    queryKey: approvalsQueryKeys.simulations(cursor),
    queryFn: ({ signal }) => fetchSimulations({ cursor, limit: 20 }, signal),
    meta: SUPPRESS_TOAST
  })
}

export function useOpenMessageMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: openSimulation,
    onSuccess: () => invalidateApprovalViews(queryClient)
  })
}

export function useDecideProposalMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: decideProposal,
    onSuccess: (_data, vars) => {
      toast.success(
        vars.decision === 'approve'
          ? 'Disetujui dan dijalankan.'
          : 'Ditolak. Saran yang sama tidak muncul lagi selama 7 hari.'
      )
    },
    onSettled: (data) => {
      broadcastNotificationSync()
      return invalidateAfterDecision(queryClient, data?.actionType)
    }
  })
}

export function useAcknowledgeInsightMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: acknowledgeInsight,
    onSuccess: async () => {
      toast.success('Catatan ditandai sudah dibaca.')
      broadcastNotificationSync()
      await invalidateApprovalViews(queryClient)
    }
  })
}

export function useTriggerScanMutation(options?: {
  onCompleted?: (result: Awaited<ReturnType<typeof triggerManualScan>>) => void
}) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: triggerManualScan,
    onSuccess: async (result) => {
      if (result.autoSnoozed) {
        toast.info('Pemeriksaan dijeda karena keputusan sebelumnya belum dibuka.')
      } else if (options?.onCompleted) {
        options.onCompleted(result)
      } else {
        const ordered = result.proposalsCreated - result.approvalsCreated
        toast.success(
          [
            'Pemeriksaan selesai.',
            ordered > 0 ? `${ordered} belanja stok dibuat.` : '',
            result.approvalsCreated > 0
              ? `${result.approvalsCreated} keputusan menunggu kamu.`
              : 'Tidak ada keputusan baru.'
          ]
            .filter(Boolean)
            .join(' ')
        )
      }
      await invalidateApprovalViews(queryClient)
    }
  })
}
