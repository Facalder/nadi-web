'use client'

import { useState } from 'react'
import { useForm } from '@tanstack/react-form'
import { MapPinIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { getFirstFieldError } from '@/lib/form-helpers'
import { supplierPlaceFormSchema } from '@/shared/supplier-discovery'
import { useSupplierDiscovery } from '../hooks/use-discovery'
import type { SupplierSavePayload } from '../types'
import { SupplierDiscoveryResults } from './supplier-discovery-results'

const RADIUS_OPTIONS = [2, 5, 10, 25]

export function SupplierDiscoveryCard({
  canManage,
  saving,
  onSave
}: {
  canManage: boolean
  saving: boolean
  onSave: (payload: SupplierSavePayload) => void
}) {
  const [radiusKm, setRadiusKm] = useState(5)
  const discovery = useSupplierDiscovery(canManage)
  const form = useForm({
    defaultValues: { place: '' },
    validators: { onSubmit: supplierPlaceFormSchema },
    onSubmit: ({ value }) => discovery.searchByPlace({ place: value.place.trim(), radiusKm })
  })
  const busy = discovery.locating || discovery.search.isPending

  return (
    <Card>
      <CardHeader>
        <CardTitle>Cari distributor terdekat</CardTitle>
        <CardDescription>
          Lokasimu dibulatkan lalu dikirim ke OpenStreetMap untuk mencari grosir di sekitarmu.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => discovery.searchFromHere(radiusKm)}
          >
            <MapPinIcon weight="duotone" aria-hidden="true" />
            {discovery.locating ? 'Membaca lokasi…' : 'Gunakan lokasi saya'}
          </Button>
          <Select value={String(radiusKm)} onValueChange={(value) => setRadiusKm(Number(value))}>
            <SelectTrigger aria-label="Jarak pencarian" className="w-32">
              <SelectValue placeholder="Jarak…">{radiusKm} km</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {RADIUS_OPTIONS.map((value) => (
                  <SelectItem key={value} value={String(value)}>
                    {value} km
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
        {discovery.locationError && (
          <p role="alert" className="text-sm text-destructive">
            {discovery.locationError}
          </p>
        )}
        <form
          className="flex flex-col gap-2 sm:flex-row sm:items-end"
          onSubmit={(event) => {
            event.preventDefault()
            void form.handleSubmit()
          }}
        >
          <form.Field name="place">
            {(field) => {
              const err = getFirstFieldError(
                field.state.meta.errors,
                form.state.submissionAttempts > 0
              )
              return (
                <Field data-invalid={Boolean(err)} className="flex-1">
                  <FieldLabel htmlFor="discover-place">Atau tulis kota atau daerah</FieldLabel>
                  <Input
                    id="discover-place"
                    name="place"
                    autoComplete="address-level2"
                    placeholder="Contoh: Cimahi Tengah…"
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(event) => field.handleChange(event.target.value)}
                  />
                  {err && <FieldError>{err}</FieldError>}
                </Field>
              )
            }}
          </form.Field>
          <Button type="submit" variant="outline" disabled={busy}>
            {discovery.search.isPending ? 'Mencari…' : 'Cari'}
          </Button>
        </form>
        <SupplierDiscoveryResults
          result={discovery.search.data}
          canManage={canManage}
          saving={saving}
          onSave={onSave}
        />
      </CardContent>
    </Card>
  )
}
