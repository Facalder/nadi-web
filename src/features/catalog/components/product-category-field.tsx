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
import { DEFAULT_PRODUCT_CATEGORY } from '@/shared/constants'
import { useCategoriesQuery } from '../hooks/use-categories'
import { CategoryFormSheet } from './category-form-sheet'

export function ProductCategoryField({
  value,
  error,
  onChange
}: {
  value: string
  error?: string
  onChange: (next: string) => void
}) {
  const [creating, setCreating] = useState(false)
  const query = useCategoriesQuery()
  const names = new Set([
    ...(query.data ?? []).map((item) => item.name),
    DEFAULT_PRODUCT_CATEGORY,
    value
  ])

  return (
    <Field data-invalid={Boolean(error)}>
      <div className="flex items-center justify-between gap-2">
        <FieldLabel htmlFor="prod-category">Kategori</FieldLabel>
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
        onSaved={(category) => onChange(category.name)}
      />
    </Field>
  )
}
