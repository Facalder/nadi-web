'use client'

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/lib/toast'
import {
  fetchAdminSummary,
  fetchAdminWorkspaceDetail,
  fetchAdminWorkspaces,
  updateAdminWorkspaceStatus
} from '../api/admin.api'
import type { UpdateAdminWorkspaceStatusPayload } from '../types'

export const adminQueryKeys = {
  all: ['admin'] as const,
  summary: () => [...adminQueryKeys.all, 'summary'] as const,
  workspaces: (params: Record<string, unknown>) =>
    [...adminQueryKeys.all, 'workspaces', params] as const,
  detail: (id: string) => [...adminQueryKeys.all, 'workspace-detail', id] as const
}

export function useAdminSummaryQuery(enabled: boolean) {
  return useQuery({
    queryKey: adminQueryKeys.summary(),
    queryFn: ({ signal }) => fetchAdminSummary(signal),
    enabled
  })
}

export function useAdminWorkspacesQuery(
  params: { q?: string; cursor?: string; limit?: number },
  enabled: boolean
) {
  return useQuery({
    queryKey: adminQueryKeys.workspaces(params),
    queryFn: ({ signal }) => fetchAdminWorkspaces(params, signal),
    placeholderData: keepPreviousData,
    enabled
  })
}

export function useAdminWorkspaceDetailQuery(workspaceId: string | null) {
  return useQuery({
    queryKey: adminQueryKeys.detail(workspaceId ?? ''),
    queryFn: ({ signal }) => fetchAdminWorkspaceDetail(workspaceId ?? '', signal),
    enabled: Boolean(workspaceId)
  })
}

export function useAdminStatusMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (vars: { workspaceId: string; payload: UpdateAdminWorkspaceStatusPayload }) =>
      updateAdminWorkspaceStatus(vars.workspaceId, vars.payload),
    onSuccess: async (_data, vars) => {
      toast.success(
        vars.payload.status === 'suspended'
          ? 'Toko berhasil dinonaktifkan.'
          : 'Toko berhasil diaktifkan kembali.'
      )
      await queryClient.invalidateQueries({ queryKey: adminQueryKeys.all })
    }
  })
}
