'use client'

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { platformStatusQueryKey } from '@/lib/platform-status'
import { toast } from '@/lib/toast'
import {
  fetchAdminControls,
  fetchAdminSummary,
  fetchAdminWorkspaceDetail,
  fetchAdminWorkspaces,
  updateAdminControls,
  updateAdminWorkspaceStatus
} from '../api/admin.api'
import type {
  AdminStuckFilter,
  UpdateAdminWorkspaceStatusPayload,
  UpdatePlatformControlsInput
} from '../types'

export const adminQueryKeys = {
  all: ['admin'] as const,
  summary: () => [...adminQueryKeys.all, 'summary'] as const,
  workspaces: (params: Record<string, unknown>) =>
    [...adminQueryKeys.all, 'workspaces', params] as const,
  detail: (id: string) => [...adminQueryKeys.all, 'workspace-detail', id] as const,
  controls: () => [...adminQueryKeys.all, 'controls'] as const
}

export function useAdminSummaryQuery(enabled: boolean) {
  return useQuery({
    queryKey: adminQueryKeys.summary(),
    queryFn: ({ signal }) => fetchAdminSummary(signal),
    enabled
  })
}

export function useAdminWorkspacesQuery(
  params: {
    q?: string
    status?: string
    businessType?: string
    stuck?: AdminStuckFilter
    cursor?: string
    limit?: number
  },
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
    onSuccess: (_data, vars) => {
      toast.success(
        vars.payload.status === 'suspended'
          ? 'Toko berhasil dinonaktifkan.'
          : 'Toko berhasil diaktifkan kembali.'
      )
      void queryClient.invalidateQueries({ queryKey: adminQueryKeys.all })
    }
  })
}

export function useAdminControlsQuery(enabled: boolean) {
  return useQuery({
    queryKey: adminQueryKeys.controls(),
    queryFn: ({ signal }) => fetchAdminControls(signal),
    enabled
  })
}

export function useUpdateAdminControlsMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: UpdatePlatformControlsInput) => updateAdminControls(payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(adminQueryKeys.controls(), updated)
      toast.success('Pengaturan kontrol platform berhasil disimpan.')
      void queryClient.invalidateQueries({ queryKey: platformStatusQueryKey })
    }
  })
}
