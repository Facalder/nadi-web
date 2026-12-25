'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  acknowledgeInsight,
  decideProposal,
  dismissProposal,
  fetchAgentRuns,
  fetchInsights,
  fetchProposals,
  fetchSimulations,
  promoteProposal,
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
    queryClient.invalidateQueries({ queryKey: ['overview'] })
  ])
}

const SUPPRESS_TOAST = { suppressGlobalErrorToast: true } as const

export function useProposalsQuery(params: {
  riskTier?: number
  status?: string
  cursor?: string
  limit?: number
}) {
  return useQuery({
    queryKey: approvalsQueryKeys.proposals(params),
    queryFn: ({ signal }) => fetchProposals(params, signal),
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

export function usePromoteProposalMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: promoteProposal,
    onSuccess: async () => {
      toast.success('Saran dipindahkan ke halaman Perlu Izin.')
      await invalidateApprovalViews(queryClient)
    }
  })
}

export function useDismissProposalMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: dismissProposal,
    onSuccess: async () => {
      toast.success('Saran dilewati.')
      await invalidateApprovalViews(queryClient)
    }
  })
}

export function useDecideProposalMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: decideProposal,
    onSuccess: async (_data, vars) => {
      toast.success(
        vars.decision === 'approve'
          ? 'Persetujuan diterima dan dijalankan.'
          : 'Saran ditolak dan tidak dijalankan.'
      )
      await invalidateApprovalViews(queryClient)
    }
  })
}

export function useAcknowledgeInsightMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: acknowledgeInsight,
    onSuccess: async () => {
      toast.success('Catatan ditandai sudah dibaca.')
      await invalidateApprovalViews(queryClient)
    }
  })
}

export function useTriggerScanMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: triggerManualScan,
    onSuccess: async (result) => {
      if (result.autoSnoozed) {
        toast.info('Pemeriksaan dijeda sementara karena saran sebelumnya belum ditinjau.')
      } else {
        toast.success(
          `Pemeriksaan selesai: ${result.insightsCreated} catatan, ${result.proposalsCreated} saran baru.`
        )
      }
      await Promise.all([
        invalidateApprovalViews(queryClient),
        queryClient.invalidateQueries({ queryKey: ['notifications'] })
      ])
    }
  })
}
