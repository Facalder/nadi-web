'use client'

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/lib/toast'
import { authQueryKeys } from '@/features/auth'
import {
  deleteMember,
  deleteRole,
  fetchMembers,
  fetchRoles,
  provisionMember,
  resetMemberPassword,
  saveRole,
  updateMemberStatus
} from '../api/team.api'
import type { RoleSavePayload, UpdateMemberPayload } from '../types'

export const teamQueryKeys = {
  all: ['team'] as const,
  members: (params: Record<string, unknown>) => [...teamQueryKeys.all, 'members', params] as const,
  roles: () => [...teamQueryKeys.all, 'roles'] as const
}

const SUPPRESS_TOAST = { suppressGlobalErrorToast: true } as const

export function useMembersQuery(
  params: { q?: string; cursor?: string; limit?: number },
  enabled = true
) {
  return useQuery({
    queryKey: teamQueryKeys.members(params),
    queryFn: ({ signal }) => fetchMembers(params, signal),
    placeholderData: keepPreviousData,
    enabled,
    meta: SUPPRESS_TOAST
  })
}

export function useRolesQuery(enabled = true) {
  return useQuery({
    queryKey: teamQueryKeys.roles(),
    queryFn: ({ signal }) => fetchRoles(signal),
    enabled,
    meta: SUPPRESS_TOAST
  })
}

export function useTeamMutations() {
  const queryClient = useQueryClient()
  return {
    addMember: useMutation({
      mutationFn: provisionMember,
      onSuccess: async () => {
        toast.success('Akun karyawan berhasil dibuat.')
        await queryClient.invalidateQueries({ queryKey: teamQueryKeys.all })
      }
    }),
    updateMember: useMutation({
      mutationFn: (vars: { memberId: string } & UpdateMemberPayload) => {
        const { memberId, ...payload } = vars
        return updateMemberStatus(memberId, payload)
      },
      onSuccess: async () => {
        toast.success('Data karyawan diperbarui.')
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: teamQueryKeys.all }),
          queryClient.invalidateQueries({ queryKey: authQueryKeys.all })
        ])
      }
    }),
    resetPassword: useMutation({
      mutationFn: (vars: { memberId: string; temporaryPassword: string }) =>
        resetMemberPassword(vars.memberId, vars.temporaryPassword),
      onSuccess: async () => {
        toast.success('Kata sandi sementara karyawan berhasil diganti.')
      }
    }),
    removeMember: useMutation({
      mutationFn: deleteMember,
      onSuccess: async () => {
        toast.success('Karyawan dipindahkan ke Tempat Sampah.')
        await queryClient.invalidateQueries({ queryKey: teamQueryKeys.all })
      }
    }),
    saveRole: useMutation({
      mutationFn: (vars: { id?: string; payload: RoleSavePayload }) =>
        saveRole(vars.id, vars.payload),
      onSuccess: async (_d, vars) => {
        toast.success(vars.id ? 'Jabatan diperbarui.' : 'Jabatan baru dibuat.')
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: teamQueryKeys.all }),
          queryClient.invalidateQueries({ queryKey: authQueryKeys.all })
        ])
      }
    }),
    removeRole: useMutation({
      mutationFn: deleteRole,
      onSuccess: async () => {
        toast.success('Jabatan dipindahkan ke Tempat Sampah.')
        await queryClient.invalidateQueries({ queryKey: teamQueryKeys.all })
      }
    })
  }
}
