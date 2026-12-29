'use client'

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/lib/toast'
import {
  adjustProductStock,
  batchProducts,
  batchPromos,
  batchSuppliers,
  createProduct,
  createPromo,
  createPurchaseOrder,
  createSupplier,
  deleteProduct,
  deletePromo,
  deletePurchaseOrder,
  deleteSupplier,
  fetchProducts,
  fetchPromos,
  fetchPurchaseOrders,
  fetchSuppliers,
  requestStarterMenuDraft,
  seedStarterProducts,
  transitionPurchaseOrder,
  updateProduct,
  updatePromo,
  updateSupplier,
  uploadProductImage
} from '../api/catalog.api'
import type { ProductSavePayload, PromoSavePayload, SupplierSavePayload } from '../types'

export const catalogQueryKeys = {
  all: ['catalog'] as const,
  products: (params: Record<string, unknown>) =>
    [...catalogQueryKeys.all, 'products', params] as const,
  suppliers: (params: Record<string, unknown>) =>
    [...catalogQueryKeys.all, 'suppliers', params] as const,
  promos: (params: Record<string, unknown>) => [...catalogQueryKeys.all, 'promos', params] as const,
  purchaseOrders: (params: Record<string, unknown>) =>
    [...catalogQueryKeys.all, 'purchase-orders', params] as const
}

export function invalidateCatalog(queryClient: ReturnType<typeof useQueryClient>): void {
  for (const queryKey of [catalogQueryKeys.all, ['pos'], ['finance'], ['overview'], ['planning']]) {
    void queryClient.invalidateQueries({ queryKey })
  }
}

const SUPPRESS_TOAST = { suppressGlobalErrorToast: true } as const

export function useProductsQuery(
  params: {
    q?: string
    category?: string
    itemType?: string
    archived?: boolean
    cursor?: string
    limit?: number
  },
  enabled = true
) {
  return useQuery({
    queryKey: catalogQueryKeys.products(params),
    queryFn: ({ signal }) => fetchProducts(params, signal),
    enabled,
    placeholderData: keepPreviousData,
    meta: SUPPRESS_TOAST
  })
}

export function useSuppliersQuery(
  params: { q?: string; archived?: boolean; cursor?: string; limit?: number },
  enabled = true
) {
  return useQuery({
    queryKey: catalogQueryKeys.suppliers(params),
    queryFn: ({ signal }) => fetchSuppliers(params, signal),
    enabled,
    placeholderData: keepPreviousData,
    meta: SUPPRESS_TOAST
  })
}

export function usePromosQuery(params: { archived?: boolean; cursor?: string; limit?: number }) {
  return useQuery({
    queryKey: catalogQueryKeys.promos(params),
    queryFn: ({ signal }) => fetchPromos(params, signal),
    placeholderData: keepPreviousData,
    meta: SUPPRESS_TOAST
  })
}

export function usePurchaseOrdersQuery(params: { cursor?: string; limit?: number }) {
  return useQuery({
    queryKey: catalogQueryKeys.purchaseOrders(params),
    queryFn: ({ signal }) => fetchPurchaseOrders(params, signal),
    placeholderData: keepPreviousData,
    meta: SUPPRESS_TOAST
  })
}

export function useUploadProductImage() {
  return useMutation({
    mutationFn: uploadProductImage,
    onSuccess: () => toast.success('Foto menu berhasil diunggah.')
  })
}

async function runSeedStarter(opts?: {
  businessType?: string
  businessTypeLabel?: string | null
  workspaceName?: string
}) {
  const label = opts?.businessTypeLabel?.trim() ?? ''
  const customItems =
    opts?.businessType === 'other_fnb' && label.length >= 2
      ? await requestStarterMenuDraft({
          businessTypeLabel: label,
          ...(opts.workspaceName?.trim() ? { workspaceName: opts.workspaceName.trim() } : {})
        }).then(
          (res) => res.items,
          () => undefined
        )
      : undefined
  return seedStarterProducts({ customItems })
}

export function useCatalogMutations() {
  const queryClient = useQueryClient()

  return {
    saveProduct: useMutation({
      mutationFn: (vars: { id?: string; payload: ProductSavePayload }) =>
        vars.id ? updateProduct(vars.id, vars.payload) : createProduct(vars.payload),
      onSuccess: (_d, vars) => {
        const isRaw = vars.payload.itemType === 'raw_material'
        toast.success(
          vars.id
            ? `Perubahan ${isRaw ? 'bahan' : 'menu'} disimpan.`
            : `${isRaw ? 'Bahan' : 'Menu'} baru ditambahkan.`
        )
        invalidateCatalog(queryClient)
      }
    }),
    adjustStock: useMutation({
      mutationFn: (vars: { id: string; qtyDelta: number; reason?: string }) =>
        adjustProductStock(vars.id, { qtyDelta: vars.qtyDelta, reason: vars.reason }),
      onSuccess: () => {
        toast.success('Jumlah stok berhasil diperbarui.')
        invalidateCatalog(queryClient)
      }
    }),
    removeProduct: useMutation({
      mutationFn: deleteProduct,
      onSuccess: () => {
        toast.success('Data dipindahkan ke Tempat Sampah.')
        invalidateCatalog(queryClient)
      }
    }),
    seedStarter: useMutation({
      mutationFn: runSeedStarter,
      onSuccess: (res) => {
        toast.success(`${res.insertedCount} data contoh ditambahkan ke Menu Jual & Bahan Baku.`)
        invalidateCatalog(queryClient)
      }
    }),
    saveSupplier: useMutation({
      mutationFn: (vars: { id?: string; payload: SupplierSavePayload }) =>
        vars.id ? updateSupplier(vars.id, vars.payload) : createSupplier(vars.payload),
      onSuccess: (_d, vars) => {
        toast.success(vars.id ? 'Data pemasok diperbarui.' : 'Pemasok baru ditambahkan.')
        invalidateCatalog(queryClient)
      }
    }),
    removeSupplier: useMutation({
      mutationFn: deleteSupplier,
      onSuccess: () => {
        toast.success('Pemasok dipindahkan ke Tempat Sampah.')
        invalidateCatalog(queryClient)
      }
    }),
    savePromo: useMutation({
      mutationFn: (vars: { id?: string; payload: PromoSavePayload }) =>
        vars.id ? updatePromo(vars.id, vars.payload) : createPromo(vars.payload),
      onSuccess: (_d, vars) => {
        toast.success(vars.id ? 'Promo diperbarui.' : 'Promo baru dibuat.')
        invalidateCatalog(queryClient)
      }
    }),
    removePromo: useMutation({
      mutationFn: deletePromo,
      onSuccess: () => {
        toast.success('Promo dipindahkan ke Tempat Sampah.')
        invalidateCatalog(queryClient)
      }
    }),
    createPo: useMutation({
      mutationFn: createPurchaseOrder,
      onSuccess: () => {
        toast.success('Belanja stok berhasil dibuat.')
        invalidateCatalog(queryClient)
      }
    }),
    transitionPo: useMutation({
      mutationFn: (vars: {
        poId: string
        action: 'issue' | 'receive' | 'cancel'
        recordCashflow?: boolean
      }) =>
        transitionPurchaseOrder(vars.poId, vars.action, { recordCashflow: vars.recordCashflow }),
      onSuccess: (_d, vars) => {
        const msg =
          vars.action === 'receive'
            ? vars.recordCashflow === false
              ? 'Stok diterima dan jumlah stok sudah bertambah.'
              : 'Stok diterima dan pengeluaran kas otomatis dicatat.'
            : vars.action === 'issue'
              ? 'Belanja stok ditandai sudah dikirim.'
              : 'Belanja stok dibatalkan.'
        toast.success(msg)
        invalidateCatalog(queryClient)
      }
    }),
    removePo: useMutation({
      mutationFn: deletePurchaseOrder,
      onSuccess: () => {
        toast.success('Belanja stok dipindahkan ke Tempat Sampah.')
        invalidateCatalog(queryClient)
      }
    })
  }
}

export function useCatalogBatchMutations() {
  const queryClient = useQueryClient()
  return {
    batchProducts: useMutation({
      mutationFn: batchProducts,
      onSuccess: () => invalidateCatalog(queryClient)
    }),
    batchSuppliers: useMutation({
      mutationFn: batchSuppliers,
      onSuccess: () => invalidateCatalog(queryClient)
    }),
    batchPromos: useMutation({
      mutationFn: batchPromos,
      onSuccess: () => invalidateCatalog(queryClient)
    })
  }
}
