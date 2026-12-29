'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { StarterDraftRequest, StarterSeedProduct } from '@/shared/starter-seed-schemas'
import {
  commitProductImport,
  createQuickProduct,
  createWorkspace,
  generateStarterMenuDraft,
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

export function useStarterMenuDraftQuery(params: {
  businessTypeLabel: string
  workspaceName?: string
  enabled: boolean
}) {
  const normalizedLabel = params.businessTypeLabel.trim().toLowerCase()
  return useQuery({
    queryKey: ['onboarding', 'starter-draft', normalizedLabel] as const,
    queryFn: ({ signal }) =>
      generateStarterMenuDraft(
        {
          businessTypeLabel: params.businessTypeLabel.trim(),
          ...(params.workspaceName?.trim() ? { workspaceName: params.workspaceName.trim() } : {})
        },
        signal
      ),
    enabled: params.enabled && normalizedLabel.length >= 2,
    staleTime: Infinity,
    retry: 0,
    meta: SUPPRESS_TOAST_META
  })
}

export function useRegenerateStarterDraftMutation() {
  return useMutation({
    mutationFn: (payload: StarterDraftRequest) => generateStarterMenuDraft(payload),
    meta: SUPPRESS_TOAST_META
  })
}

export function useSeedStarterMutation() {
  return useMutation({
    mutationFn: (vars: { excludeSkus: string[]; customItems?: StarterSeedProduct[] }) =>
      seedStarterCatalog(vars.excludeSkus, vars.customItems),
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
