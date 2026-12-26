'use client'

import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/lib/toast'
import type { SupplierSearchInput } from '@/shared/supplier-discovery'
import { discoverSuppliers, fetchSupplierOffers, saveSupplierPrice } from '../api/discovery.api'
import { catalogQueryKeys } from './use-catalog'

const offersKey = (productId: string) =>
  [...catalogQueryKeys.all, 'supplier-offers', productId] as const

export function useSupplierDiscovery(canManage: boolean) {
  const [locationError, setLocationError] = useState<string | null>(null)
  const [locating, setLocating] = useState(false)
  const search = useMutation({ mutationFn: discoverSuppliers })

  function searchByPlace(input: SupplierSearchInput) {
    setLocationError(null)
    search.mutate(input)
  }

  function searchFromHere(radiusKm: number) {
    setLocationError(null)
    if (!('geolocation' in navigator)) {
      setLocationError('Perangkat ini tidak mendukung lokasi. Tulis nama kotamu di bawah.')
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false)
        search.mutate({
          latitude: coords.latitude,
          longitude: coords.longitude,
          radiusKm,
          saveAsStoreLocation: canManage
        })
      },
      (error) => {
        setLocating(false)
        setLocationError(
          error.code === error.PERMISSION_DENIED
            ? 'Izin lokasi ditolak. Tulis nama kota atau daerahmu di bawah.'
            : 'Lokasi belum terbaca. Coba lagi atau tulis nama kotamu di bawah.'
        )
      },
      { timeout: 10_000, maximumAge: 300_000 }
    )
  }

  return { search, locating, locationError, searchByPlace, searchFromHere }
}

export function useSupplierOffersQuery(productId: string) {
  return useQuery({
    queryKey: offersKey(productId),
    queryFn: ({ signal }) => fetchSupplierOffers(productId, signal),
    enabled: Boolean(productId)
  })
}

export function useSaveSupplierPriceMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: saveSupplierPrice,
    onSuccess: async (_data, input) => {
      toast.success('Harga pemasok dicatat.')
      await queryClient.invalidateQueries({ queryKey: offersKey(input.productId) })
    }
  })
}
