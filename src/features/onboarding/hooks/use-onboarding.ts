'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  commitProductImport,
  createQuickProduct,
  createWorkspace,
  seedStarterCatalog,
  uploadProductImport
} from '../api/onboarding.api'

const SUPPRESS_TOAST_META = { suppressGlobalErrorToast: true } as const

export function useCreateWorkspaceMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (vars: {
      payload: Parameters<typeof createWorkspace>[0]
      idempotencyKey?: string
    }) => createWorkspace(vars.payload, vars.idempotencyKey),
    meta: SUPPRESS_TOAST_META,
    onSuccess: async () => {
      await queryClient.cancelQueries({
        predicate: (query) => query.queryKey[0] !== 'auth'
      })
      queryClient.removeQueries({
        predicate: (query) => query.queryKey[0] !== 'auth'
      })
      await queryClient.invalidateQueries({ queryKey: ['auth'] })
    }
  })
}

export function useSeedStarterMutation() {
  return useMutation({
    mutationFn: seedStarterCatalog,
    meta: SUPPRESS_TOAST_META
  })
}

export function useCreateQuickProductMutation() {
  return useMutation({
    mutationFn: createQuickProduct,
    meta: SUPPRESS_TOAST_META
  })
}

export function useUploadProductImportMutation() {
  return useMutation({
    mutationFn: (vars: { file: File; idempotencyKey?: string }) =>
      uploadProductImport(vars.file, vars.idempotencyKey),
    meta: SUPPRESS_TOAST_META
  })
}

export function useCommitProductImportMutation() {
  return useMutation({
    mutationFn: commitProductImport,
    meta: SUPPRESS_TOAST_META
  })
}
