'use client'

import { useState } from 'react'
import { useForm } from '@tanstack/react-form'
import { RupiahField } from '@/components/layout/rupiah-input'
import { DataErrorState, DataLoadingState } from '@/components/layout/state-views'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { getFirstFieldError } from '@/lib/form-helpers'
import { formatIdr } from '@/shared/format'
import { supplierPriceFormSchema, type SupplierOfferDto } from '@/shared/supplier-discovery'
import { useProductsQuery } from '../hooks/use-catalog'
import { useSaveSupplierPriceMutation, useSupplierOffersQuery } from '../hooks/use-discovery'

function OfferList({ offers }: { offers: readonly SupplierOfferDto[] }) {
  if (offers.length === 0) {
    return <p className="text-sm text-muted-foreground">Belum ada pemasok tersimpan.</p>
  }
  return (
    <ul className="flex flex-col divide-y divide-border">
      {offers.map((offer) => (
        <li key={offer.supplierId} className="flex items-center justify-between gap-3 py-2.5">
          <span className="flex min-w-0 flex-col">
            <span className="text-sm font-medium text-foreground">{offer.supplierName}</span>
            <span className="text-xs text-muted-foreground">
              {offer.distanceKm === null ? 'Jarak belum diketahui' : `${offer.distanceKm} km`}
            </span>
          </span>
          <span className="type-numeric text-sm">
            {offer.unitPriceIdr === null ? 'Belum ada harga' : formatIdr(offer.unitPriceIdr)}
          </span>
        </li>
      ))}
    </ul>
  )
}

function PriceForm({
  productId,
  offers
}: {
  productId: string
  offers: readonly SupplierOfferDto[]
}) {
  const save = useSaveSupplierPriceMutation()
  const form = useForm({
    defaultValues: { supplierId: '', unitPriceIdr: null as number | null },
    validators: { onSubmit: supplierPriceFormSchema },
    onSubmit: async ({ value }) => {
      await save.mutateAsync({
        productId,
        supplierId: value.supplierId,
        unitPriceIdr: value.unitPriceIdr!
      })
      form.reset()
    }
  })

  return (
    <form
      className="flex flex-col gap-2 sm:flex-row sm:items-end"
      onSubmit={(event) => {
        event.preventDefault()
        void form.handleSubmit()
      }}
    >
      <form.Field name="supplierId">
        {(field) => {
          const err = getFirstFieldError(field.state.meta.errors, form.state.submissionAttempts > 0)
          const selected = offers.find((offer) => offer.supplierId === field.state.value)
          return (
            <Field data-invalid={Boolean(err)} className="flex-1">
              <FieldLabel htmlFor="offer-supplier">Catat harga dari</FieldLabel>
              <Select
                name="supplierId"
                value={field.state.value}
                onValueChange={(value) => field.handleChange(value ?? '')}
              >
                <SelectTrigger id="offer-supplier" className="w-full">
                  <SelectValue placeholder="Pilih pemasok…">{selected?.supplierName}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {offers.map((offer) => (
                      <SelectItem key={offer.supplierId} value={offer.supplierId}>
                        {offer.supplierName}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              {err && <FieldError>{err}</FieldError>}
            </Field>
          )
        }}
      </form.Field>
      <form.Field name="unitPriceIdr">
        {(field) => (
          <RupiahField
            id="offer-price"
            name="unitPriceIdr"
            label="Harga beli per satuan"
            placeholder="0…"
            error={getFirstFieldError(field.state.meta.errors, form.state.submissionAttempts > 0)}
            value={field.state.value}
            onValueChange={field.handleChange}
          />
        )}
      </form.Field>
      <Button type="submit" variant="outline" disabled={save.isPending}>
        Simpan harga
      </Button>
    </form>
  )
}

export function SupplierOffersCard({ canManage }: { canManage: boolean }) {
  const [productId, setProductId] = useState('')
  const products = useProductsQuery({ limit: 100 })
  const offers = useSupplierOffersQuery(productId)
  const items = products.data?.items ?? []
  const selected = items.find((item) => item.id === productId)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Bandingkan harga pemasok</CardTitle>
        <CardDescription>
          Diurutkan dari harga termurah, lalu jarak terdekat, memakai catatan belanjamu.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <Select value={productId} onValueChange={(value) => setProductId(value ?? '')}>
          <SelectTrigger aria-label="Pilih menu atau bahan" className="w-full sm:w-80">
            <SelectValue placeholder="Pilih menu atau bahan…">{selected?.name}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {items.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        {productId && offers.isPending && <DataLoadingState rows={2} />}
        {productId && offers.isError && <DataErrorState onRetry={() => void offers.refetch()} />}
        {productId && offers.data && (
          <>
            <OfferList offers={offers.data} />
            {canManage && offers.data.length > 0 && (
              <PriceForm key={productId} productId={productId} offers={offers.data} />
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}
