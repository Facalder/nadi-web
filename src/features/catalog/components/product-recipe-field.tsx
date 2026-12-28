'use client'

import { NumberStepperInput } from '@/components/layout/number-stepper-field'
import { Label } from '@/components/ui/label'
import { TrashIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { useRawMaterialsQuery } from '../hooks/use-stock'
import type { ProductItem, RecipeIngredient } from '../types'

const SMALLER_UNIT: Partial<Record<ProductItem['unit'], string>> = { kg: 'gram', liter: 'ml' }

function getMaterialsMessage(status: 'pending' | 'error' | 'success'): string {
  if (status === 'pending') return 'Memuat bahan…'
  if (status === 'error') return 'Daftar bahan gagal dimuat. Muat ulang halaman ini.'
  return 'Semua bahan sudah dipakai, atau belum ada bahan baku di Menu & Stok.'
}

function RecipeRow({
  item,
  material,
  onQtyChange,
  onRemove
}: {
  item: RecipeIngredient
  material: ProductItem | undefined
  onQtyChange: (qty: number) => void
  onRemove: () => void
}) {
  const name = material?.name ?? 'Bahan'
  const smallerUnit = material ? SMALLER_UNIT[material.unit] : undefined
  const inputId = `recipe-${item.ingredientId}`
  return (
    <li className="flex flex-col gap-1.5 border-b border-border px-3 py-2.5 last:border-b-0">
      <div className="flex flex-wrap items-center gap-2">
        <Label
          htmlFor={inputId}
          className="min-w-0 flex-1 text-sm font-medium break-words leading-snug"
        >
          {name}
        </Label>
        <NumberStepperInput
          id={inputId}
          name={inputId}
          min={1}
          step={1}
          placeholder="150…"
          value={item.qtyRequired || null}
          onValueChange={(next) => onQtyChange(next ?? 0)}
          className="w-40 shrink-0"
        />
        <span className="shrink-0 text-sm text-muted-foreground">{material?.unit}</span>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={`Hapus ${name} dari resep`}
          onClick={onRemove}
        >
          <TrashIcon aria-hidden="true" />
        </Button>
      </div>
      {smallerUnit && (
        <p className="text-xs text-muted-foreground">
          Takaran harus bilangan bulat. Ubah satuan {name} ke {smallerUnit} kalau pemakaian per
          porsi kurang dari 1 {material?.unit}.
        </p>
      )}
    </li>
  )
}

export function ProductRecipeField({
  value,
  error,
  onChange
}: {
  value: readonly RecipeIngredient[]
  error?: string
  onChange: (next: RecipeIngredient[]) => void
}) {
  const query = useRawMaterialsQuery()
  const materials = new Map((query.data ?? []).map((item) => [item.id, item]))
  const available = (query.data ?? []).filter(
    (item) => !value.some((row) => row.ingredientId === item.id)
  )

  return (
    <Field data-invalid={Boolean(error)}>
      <FieldLabel htmlFor="recipe-add">Resep per porsi (opsional)</FieldLabel>
      <FieldDescription>
        Stok bahan berkurang otomatis setiap menu ini terjual. Kosongkan kalau stok dihitung per
        menu.
      </FieldDescription>
      {value.length > 0 && (
        <Card className="block gap-0 overflow-hidden rounded-lg p-0">
          <ul className="divide-y divide-border">
            {value.map((row) => (
              <RecipeRow
                key={row.ingredientId}
                item={row}
                material={materials.get(row.ingredientId)}
                onQtyChange={(qtyRequired) =>
                  onChange(
                    value.map((item) =>
                      item.ingredientId === row.ingredientId ? { ...item, qtyRequired } : item
                    )
                  )
                }
                onRemove={() =>
                  onChange(value.filter((item) => item.ingredientId !== row.ingredientId))
                }
              />
            ))}
          </ul>
        </Card>
      )}
      <Select
        value=""
        onValueChange={(next) =>
          next && onChange([...value, { ingredientId: String(next), qtyRequired: 0 }])
        }
      >
        <SelectTrigger id="recipe-add" className="w-full">
          <SelectValue placeholder="Tambah bahan…" />
        </SelectTrigger>
        <SelectContent emptyMessage={getMaterialsMessage(query.status)}>
          <SelectGroup>
            {available.map((item) => (
              <SelectItem key={item.id} value={item.id}>
                {item.name} ({item.unit})
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      {error && <FieldError>{error}</FieldError>}
    </Field>
  )
}
