'use client'

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/lib/toast'
import { deleteMediaAsset, fetchMediaAssets, uploadMediaAsset } from '../api/media.api'
import type { MediaListParams } from '../types'

export const mediaQueryKeys = {
  all: ['media'] as const,
  list: (params: MediaListParams) => [...mediaQueryKeys.all, 'list', params] as const
}

export function useMediaAssetsQuery(params: MediaListParams, enabled = true) {
  return useQuery({
    queryKey: mediaQueryKeys.list(params),
    queryFn: ({ signal }) => fetchMediaAssets(params, signal),
    placeholderData: keepPreviousData,
    enabled,
    meta: { suppressGlobalErrorToast: true }
  })
}

export function useMediaUploadMutation(options: { successToast?: boolean } = {}) {
  const queryClient = useQueryClient()
  const { successToast = true } = options
  return useMutation({
    mutationFn: uploadMediaAsset,
    onSuccess: async (asset) => {
      if (successToast) toast.success(`${asset.originalName} berhasil diunggah.`)
      await queryClient.invalidateQueries({ queryKey: mediaQueryKeys.all })
    }
  })
}

export function useMediaMutations() {
  const queryClient = useQueryClient()
  return {
    upload: useMediaUploadMutation(),
    remove: useMutation({
      mutationFn: deleteMediaAsset,
      onSuccess: async () => {
        toast.success('Berkas dipindahkan ke Tempat Sampah.')
        await queryClient.invalidateQueries({ queryKey: mediaQueryKeys.all })
      }
    })
  }
}
