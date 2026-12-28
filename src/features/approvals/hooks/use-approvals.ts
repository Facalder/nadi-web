'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/lib/toast'
import { broadcastNotificationSync } from '@/lib/api-feedback'
import { invalidateAfterDecision } from '@/lib/proposal-invalidation'
import type { AiProposalStatus } from '@/shared/enums'
import {
  acknowledgeInsight,
  decideProposal,
  fetchAgentRuns,
  fetchCollaborationReport,
  fetchInsights,
  fetchProposals,
  fetchSimulations,
  openSimulation,
  resetLearningPreferences,
  rollbackExecutedProposal,
  triggerManualScan
} from '../api/approvals.api'

export const approvalsQueryKeys = {
  all: ['approvals'] as const,
  proposals: (params: { riskTier?: number; status?: AiProposalStatus; cursor?: string }) =>
    [...approvalsQueryKeys.all, 'proposals', params] as const,
  insights: (params: { unacknowledgedOnly?: boolean; cursor?: string }) =>
    [...approvalsQueryKeys.all, 'insights', params] as const,
  runs: (cursor?: string) => [...approvalsQueryKeys.all, 'runs', cursor] as const,
  simulations: (cursor?: string) => [...approvalsQueryKeys.all, 'simulations', cursor] as const,
  report: () => [...approvalsQueryKeys.all, 'report'] as const
}

function invalidateApprovalViews(queryClient: ReturnType<typeof useQueryClient>) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: approvalsQueryKeys.all }),
    queryClient.invalidateQueries({ queryKey: ['overview'] }),
    queryClient.invalidateQueries({ queryKey: ['catalog'] }),
    queryClient.invalidateQueries({ queryKey: ['pos'] }),
    queryClient.invalidateQueries({ queryKey: ['planning'] }),
    queryClient.invalidateQueries({ queryKey: ['notifications'] })
  ])
}

const SUPPRESS_TOAST = { suppressGlobalErrorToast: true } as const

export function useProposalsQuery(
  params: {
    riskTier?: number
    status?: AiProposalStatus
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
      if (vars.decision === 'approve') {
        toast.success('Disetujui dan dijalankan.')
      } else if (vars.decision === 'escalate') {
        toast.success('Diajukan ke pemilik untuk persetujuan.')
      } else {
        toast.success('Ditolak. Preferensi penolakan dicatat untuk pemeriksaan berikutnya.')
      }
    },
    onSettled: () => {
      broadcastNotificationSync()
      return invalidateAfterDecision(queryClient)
    }
  })
}

export function useCollaborationReportQuery(enabled = true) {
  return useQuery({
    queryKey: approvalsQueryKeys.report(),
    queryFn: ({ signal }) => fetchCollaborationReport(signal),
    enabled,
    meta: SUPPRESS_TOAST
  })
}

export function useResetLearningMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: resetLearningPreferences,
    onSuccess: async () => {
      toast.success('Penyesuaian koreksi otomatis telah diatur ulang.')
      await invalidateApprovalViews(queryClient)
    }
  })
}

export function useRollbackProposalMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: rollbackExecutedProposal,
    onSuccess: async (res) => {
      toast.success(
        res.downgradedAutoRestock
          ? 'Tindakan ditarik kembali dan belanja otomatis dinonaktifkan.'
          : 'Tindakan berhasil ditarik kembali.'
      )
      broadcastNotificationSync()
      await invalidateAfterDecision(queryClient)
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
    onSuccess: (result) => {
      if (result.run.status === 'running') {
        const updated = queryClient.setQueryData<Record<string, unknown>>(
          ['overview', 'today'],
          (prev) => (prev ? { ...prev, hasRunningScan: true } : prev)
        )
        if (!updated) {
          void queryClient.invalidateQueries({ queryKey: ['overview', 'today'] })
        }
        toast.info('Pemeriksaan berjalan di latar. Kamu bisa lanjut bekerja.')
        return
      }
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
      void invalidateApprovalViews(queryClient)
    }
  })
}
