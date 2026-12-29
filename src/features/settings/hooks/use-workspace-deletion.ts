'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/lib/toast'
import { authQueryKeys } from '@/features/auth'
import { getPublicEnv } from '@/shared/env'
import {
  deleteCurrentWorkspace,
  fetchDeletedWorkspaces,
  requestWorkspaceDeletionCode,
  restoreDeletedWorkspace
} from '../api/settings.api'

const DELETED_KEY = ['settings', 'deleted-workspaces'] as const
const INLINE_ERROR = { suppressGlobalErrorToast: true } as const

export function useRequestDeletionCode() {
  return useMutation({ mutationFn: requestWorkspaceDeletionCode, meta: INLINE_ERROR })
}

export function useDeleteWorkspace() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: deleteCurrentWorkspace,
    meta: INLINE_ERROR,
    onSuccess: async () => {
      toast.success(
        `Toko dihapus. Bisa dipulihkan dalam ${getPublicEnv().NEXT_PUBLIC_TRASH_RETENTION_DAYS} hari.`
      )
      queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== 'auth' })
      await queryClient.invalidateQueries({ queryKey: authQueryKeys.all })
    }
  })
}

export function useDeletedWorkspacesQuery() {
  return useQuery({
    queryKey: DELETED_KEY,
    queryFn: ({ signal }) => fetchDeletedWorkspaces(signal),
    meta: INLINE_ERROR
  })
}

export function useRestoreWorkspace() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: restoreDeletedWorkspace,
    onSuccess: async () => {
      toast.success('Toko dipulihkan.')
      await queryClient.invalidateQueries({ queryKey: DELETED_KEY })
      await queryClient.invalidateQueries({ queryKey: authQueryKeys.all })
    }
  })
}
