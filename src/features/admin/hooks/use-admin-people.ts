'use client'

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/lib/toast'
import { fetchAdminAudit, fetchAdminUsers, updateUserAccess } from '../api/admin-people.api'
import type { ListAdminAuditQuery, ListAdminUsersQuery, UpdateUserAccessInput } from '../types'
import { adminQueryKeys } from './use-admin'

export const adminPeopleQueryKeys = {
  users: () => [...adminQueryKeys.all, 'users'] as const,
  audit: () => [...adminQueryKeys.all, 'audit'] as const
}

export function useAdminUsersQuery(params: Partial<ListAdminUsersQuery>) {
  return useQuery({
    queryKey: [...adminPeopleQueryKeys.users(), params],
    queryFn: ({ signal }) => fetchAdminUsers(params, signal),
    placeholderData: keepPreviousData
  })
}

export function useAdminAuditQuery(params: Partial<ListAdminAuditQuery>) {
  return useQuery({
    queryKey: [...adminPeopleQueryKeys.audit(), params],
    queryFn: ({ signal }) => fetchAdminAudit(params, signal),
    placeholderData: keepPreviousData
  })
}

export function useUserAccessMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (vars: { userId: string; payload: UpdateUserAccessInput }) =>
      updateUserAccess(vars.userId, vars.payload),
    onSuccess: (_data, vars) => {
      toast.success(
        vars.payload.action === 'block'
          ? 'Akun diblokir dan dikeluarkan dari semua perangkat.'
          : 'Akun bisa dipakai masuk lagi.'
      )
      void queryClient.invalidateQueries({ queryKey: adminPeopleQueryKeys.users() })
      void queryClient.invalidateQueries({ queryKey: adminPeopleQueryKeys.audit() })
    }
  })
}
