'use client'

import { useEffect } from 'react'
import { PlusIcon } from '@phosphor-icons/react'
import { useForm } from '@tanstack/react-form'
import { FormSheetFrame } from '@/components/layout/form-sheet-frame'
import { Button } from '@/components/ui/button'
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldSet,
  FieldLegend
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { getFirstFieldError } from '@/lib/form-helpers'
import { optionGroupFormSchema, type OptionGroupInput } from '@/shared/menu-options'
import { useOptionGroupMutations } from '../hooks/use-option-groups'
import { useRawMaterialsQuery } from '../hooks/use-stock'
import type { MenuOptionGroup } from '../types'
import { OptionRowFields } from './option-row-fields'

const EMPTY_OPTION: OptionGroupInput['options'][number] = {
  name: '',
  priceDeltaIdr: 0,
  ingredientId: null,
  ingredientQty: null,
  isActive: true
}

const SELECT_LIMITS = [
  { name: 'minSelect', label: 'Minimal pilih', hint: '0 berarti boleh dilewati.' },
  { name: 'maxSelect', label: 'Maksimal pilih', hint: '1 berarti hanya satu pilihan.' }
] as const

function buildDefaults(editing: MenuOptionGroup | null): OptionGroupInput {
  if (!editing) return { name: '', minSelect: 0, maxSelect: 1, options: [EMPTY_OPTION] }
  return {
    name: editing.name,
    minSelect: editing.minSelect,
    maxSelect: editing.maxSelect,
    options: editing.options.map((option) => ({
      id: option.id,
      name: option.name,
      priceDeltaIdr: option.priceDeltaIdr,
      ingredientId: option.ingredientId,
      ingredientQty: option.ingredientQty,
      isActive: option.isActive
    }))
  }
}

function OptionRowsField({
  rows,
  error,
  onChange
}: {
  rows: OptionGroupInput['options']
  error?: string
  onChange: (next: OptionGroupInput['options']) => void
}) {
  const materials = useRawMaterialsQuery().data ?? []
  return (
    <FieldSet className="flex flex-col gap-3">
      <FieldLegend variant="label" className="mb-2 text-sm font-medium">
        Daftar pilihan
      </FieldLegend>
      {rows.length > 0 && (
        <ol className="flex flex-col gap-3">
          {rows.map((row, index) => (
            <OptionRowFields
              key={row.id ?? `new-${index}`}
              index={index}
              row={row}
              materials={materials}
              onChange={(patch) =>
                onChange(rows.map((item, i) => (i === index ? { ...item, ...patch } : item)))
              }
              onRemove={() => onChange(rows.filter((_, i) => i !== index))}
            />
          ))}
        </ol>
      )}
      {error && <FieldError>{error}</FieldError>}
      <Button
        type="button"
        variant="outline"
        disabled={rows.length >= 30}
        onClick={() => onChange([...rows, EMPTY_OPTION])}
      >
        <PlusIcon weight="duotone" data-icon="inline-start" aria-hidden="true" />
        <span>Tambah pilihan</span>
      </Button>
    </FieldSet>
  )
}

export function OptionGroupFormSheet({
  open,
  onOpenChange,
  editing
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  editing: MenuOptionGroup | null
}) {
  const { save } = useOptionGroupMutations()
  const form = useForm({
    defaultValues: buildDefaults(editing),
    validators: { onSubmit: optionGroupFormSchema },
    onSubmit: async ({ value }) => {
      await save.mutateAsync({ id: editing?.id, payload: value })
      onOpenChange(false)
    }
  })
  useEffect(() => {
    if (open) form.reset(buildDefaults(editing))
  }, [editing, form, open])

  return (
    <FormSheetFrame
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? 'Ubah pilihan menu' : 'Tambah pilihan menu'}
      description="Contoh: Ukuran, Tingkat Gula, atau Topping. Pasang ke menu lewat formulir di Menu & Stok."
      submitLabel="Simpan Pilihan"
      size="lg"
      pending={save.isPending}
      form={form}
    >
      <form.Field name="name">
        {(field) => {
          const err = getFirstFieldError(field.state.meta.errors, true)
          return (
            <Field data-invalid={Boolean(err)}>
              <FieldLabel htmlFor="option-group-name">Nama grup</FieldLabel>
              <Input
                id="option-group-name"
                name="name"
                autoComplete="off"
                maxLength={60}
                placeholder="Contoh: Ukuran…"
                aria-invalid={Boolean(err)}
                value={field.state.value}
                onChange={(e) => field.handleChange(e.target.value)}
              />
              {err && <FieldError>{err}</FieldError>}
            </Field>
          )
        }}
      </form.Field>
      <div className="grid grid-cols-2 gap-4">
        {SELECT_LIMITS.map((limit) => (
          <form.Field key={limit.name} name={limit.name}>
            {(field) => {
              const err = getFirstFieldError(field.state.meta.errors, true)
              return (
                <Field data-invalid={Boolean(err)}>
                  <FieldLabel htmlFor={limit.name}>{limit.label}</FieldLabel>
                  <Input
                    id={limit.name}
                    name={limit.name}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={30}
                    autoComplete="off"
                    placeholder="1…"
                    aria-invalid={Boolean(err)}
                    value={field.state.value}
                    onChange={(e) => field.handleChange(Number(e.target.value))}
                  />
                  <FieldDescription>{limit.hint}</FieldDescription>
                  {err && <FieldError>{err}</FieldError>}
                </Field>
              )
            }}
          </form.Field>
        ))}
      </div>
      <form.Field name="options">
        {(field) => {
          return (
            <OptionRowsField
              rows={field.state.value}
              error={getFirstFieldError(field.state.meta.errors, true)}
              onChange={field.handleChange}
            />
          )
        }}
      </form.Field>
    </FormSheetFrame>
  )
}
