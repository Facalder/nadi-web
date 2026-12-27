'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { getDefaultCategory } from '@/shared/constants'
import type { ProductItemType } from '@/shared/enums'
import { useCategoriesQuery } from '../hooks/use-categories'
import { CategoryFormSheet } from './category-form-sheet'

export function ProductCategoryField({
  value,
  itemType,
  error,
  onChange
}: {
  value: string
  itemType: ProductItemType
  error?: string
  onChange: (next: string) => void
}) {
  const [creating, setCreating] = useState(false)
  const query = useCategoriesQuery(itemType)
  const names = new Set([
    ...(query.data ?? []).map((item) => item.name),
    getDefaultCategory(itemType),
    value
  ])
  const label = itemType === 'raw_material' ? 'Kategori bahan' : 'Kategori menu'

  return (
    <Field data-invalid={Boolean(error)}>
      <div className="flex items-center justify-between gap-2">
        <FieldLabel htmlFor="prod-category">{label}</FieldLabel>
        <Button type="button" variant="link" onClick={() => setCreating(true)}>
          Kategori baru
        </Button>
      </div>
      <Select value={value} onValueChange={(next) => next && onChange(next)}>
        <SelectTrigger id="prod-category" className="w-full">
          <SelectValue placeholder="Pilih kategori…" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {[...names].filter(Boolean).map((name) => (
              <SelectItem key={name} value={name}>
                {name}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      {query.isError && (
        <p className="text-xs text-muted-foreground">
          Daftar kategori gagal dimuat. Muat ulang halaman ini.
        </p>
      )}
      {error && <FieldError>{error}</FieldError>}
      <CategoryFormSheet
        open={creating}
        onOpenChange={setCreating}
        itemType={itemType}
        onSaved={(category) => onChange(category.name)}
      />
    </Field>
  )
}
