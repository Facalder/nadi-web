'use client'

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/lib/toast'
import { authQueryKeys } from '@/features/auth'
import {
  activateKillSwitch,
  changeAccountPassword,
  fetchAccountSessions,
  fetchAuditLogs,
  fetchCurrentWorkspace,
  fetchGovernancePolicy,
  fetchTrashDetail,
  fetchTrashItems,
  purgeExpiredTrash,
  purgeTrashItem,
  restoreTrashItem,
  resumeKillSwitch,
  revokeAccountSession,
  revokeOtherAccountSessions,
  updateAccountName,
  updateCurrentWorkspace,
  updateGovernancePolicy
} from '../api/settings.api'

export const settingsQueryKeys = {
  all: ['settings'] as const,
  workspace: () => [...settingsQueryKeys.all, 'workspace'] as const,
  policy: () => [...settingsQueryKeys.all, 'policy'] as const,
  sessions: () => [...settingsQueryKeys.all, 'sessions'] as const,
  audit: (params: Record<string, unknown>) => [...settingsQueryKeys.all, 'audit', params] as const,
  trash: (params: Record<string, unknown>) => [...settingsQueryKeys.all, 'trash', params] as const
}

const SUPPRESS_TOAST = { suppressGlobalErrorToast: true } as const

export function useWorkspaceProfileQuery(enabled = true) {
  return useQuery({
    queryKey: settingsQueryKeys.workspace(),
    queryFn: ({ signal }) => fetchCurrentWorkspace(signal),
    enabled,
    meta: SUPPRESS_TOAST
  })
}

export function useGovernancePolicyQuery(enabled = true) {
  return useQuery({
    queryKey: settingsQueryKeys.policy(),
    queryFn: ({ signal }) => fetchGovernancePolicy(signal),
    enabled,
    meta: SUPPRESS_TOAST
  })
}

export function useAccountSessionsQuery(enabled = true) {
  return useQuery({
    queryKey: settingsQueryKeys.sessions(),
    queryFn: ({ signal }) => fetchAccountSessions(signal),
    enabled,
    refetchInterval: 15_000,
    refetchOnWindowFocus: 'always',
    meta: SUPPRESS_TOAST
  })
}

export function useAuditLogsQuery(
  params: { eventCategory?: string; cursor?: string; limit?: number },
  enabled = true
) {
  return useQuery({
    queryKey: settingsQueryKeys.audit(params),
    queryFn: ({ signal }) => fetchAuditLogs(params, signal),
    placeholderData: keepPreviousData,
    enabled,
    meta: SUPPRESS_TOAST
  })
}

export function useTrashDetailQuery(trashId: string | null) {
  return useQuery({
    queryKey: [...settingsQueryKeys.all, 'trash-detail', trashId] as const,
    queryFn: ({ signal }) => fetchTrashDetail(trashId ?? '', signal),
    enabled: Boolean(trashId),
    meta: SUPPRESS_TOAST
  })
}

export function useTrashQuery(
  params: { entityType?: string; cursor?: string; limit?: number },
  enabled = true
) {
  return useQuery({
    queryKey: settingsQueryKeys.trash(params),
    queryFn: ({ signal }) => fetchTrashItems(params, signal),
    placeholderData: keepPreviousData,
    enabled,
    meta: SUPPRESS_TOAST
  })
}

export function useAccountMutations() {
  const queryClient = useQueryClient()
  return {
    updateProfile: useMutation({
      mutationFn: updateAccountName,
      onSuccess: async () => {
        toast.success('Nama profil akun berhasil diperbarui.')
        await queryClient.invalidateQueries({ queryKey: authQueryKeys.all })
      }
    }),
    changePassword: useMutation({
      mutationFn: changeAccountPassword,
      onSuccess: async () => {
        toast.success('Kata sandi akun berhasil diperbarui.')
        await queryClient.invalidateQueries({ queryKey: settingsQueryKeys.sessions() })
      }
    }),
    revokeSession: useMutation({
      mutationFn: revokeAccountSession,
      onSuccess: async () => {
        toast.success('Sesi perangkat berhasil dikeluarkan.')
        await queryClient.invalidateQueries({ queryKey: settingsQueryKeys.sessions() })
      }
    }),
    revokeOtherSessions: useMutation({
      mutationFn: revokeOtherAccountSessions,
      onSuccess: async () => {
        toast.success('Semua sesi di perangkat lain berhasil dikeluarkan.')
        await queryClient.invalidateQueries({ queryKey: settingsQueryKeys.sessions() })
      }
    })
  }
}

export function useSettingsMutations() {
  const queryClient = useQueryClient()
  return {
    saveWorkspace: useMutation({
      mutationFn: updateCurrentWorkspace,
      onSuccess: async () => {
        toast.success('Profil toko berhasil diperbarui.')
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: settingsQueryKeys.workspace() }),
          queryClient.invalidateQueries({ queryKey: authQueryKeys.all })
        ])
      }
    }),
    savePolicy: useMutation({
      mutationFn: updateGovernancePolicy,
      onSuccess: async () => {
        toast.success('Aturan asisten berhasil disimpan.')
        await queryClient.invalidateQueries({ queryKey: settingsQueryKeys.policy() })
      }
    }),
    haltAssistant: useMutation({
      mutationFn: activateKillSwitch,
      onSuccess: async () => {
        toast.success('Asisten dihentikan sementara.')
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: settingsQueryKeys.policy() }),
          queryClient.invalidateQueries({ queryKey: ['approvals'] })
        ])
      }
    }),
    resumeAssistant: useMutation({
      mutationFn: resumeKillSwitch,
      onSuccess: async () => {
        toast.success('Asisten aktif kembali.')
        await queryClient.invalidateQueries({ queryKey: settingsQueryKeys.policy() })
      }
    }),
    restoreTrash: useMutation({
      mutationFn: restoreTrashItem,
      onSuccess: async () => {
        toast.success('Data berhasil dikembalikan.')
        await queryClient.invalidateQueries()
      }
    }),
    purgeTrash: useMutation({
      mutationFn: purgeTrashItem,
      onSuccess: async () => {
        toast.success('Data dihapus permanen.')
        await queryClient.invalidateQueries({ queryKey: settingsQueryKeys.all })
      }
    }),
    purgeExpired: useMutation({
      mutationFn: purgeExpiredTrash,
      onSuccess: async (res) => {
        toast.success(
          res.purgedCount > 0
            ? `${res.purgedCount} data kedaluwarsa berhasil dibersihkan.`
            : 'Tidak ada data kedaluwarsa yang perlu dibersihkan.'
        )
        await queryClient.invalidateQueries({ queryKey: settingsQueryKeys.all })
      }
    })
  }
}
