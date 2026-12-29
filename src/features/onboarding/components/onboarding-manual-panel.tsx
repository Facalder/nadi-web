'use client'

import { Card } from '@/components/ui/card'
import { useRef, useState } from 'react'
import { CheckCircleIcon, PlusIcon } from '@phosphor-icons/react'
import { useForm } from '@tanstack/react-form'
import { toast } from '@/lib/toast'
import { Button } from '@/components/ui/button'
import { FieldError } from '@/components/ui/field'
import { focusFirstInvalidField, getFirstFieldError } from '@/lib/form-helpers'
import {
  QuickNameField,
  QuickPriceField,
  QuickProductList,
  QuickStockField,
  UnitSelector
} from '@/features/onboarding/components/onboarding-manual-parts'
import type { OnboardingDraft, QuickProductItem } from '@/features/onboarding/types'
import { quickProductSchema } from '@/shared/auth-schemas'
import type { ProductUnit } from '@/shared/enums'
import { createRandomUuid } from '@/shared/random-id'

const MAX_QUICK_PRODUCTS = 5
const DEFAULT_QUICK_VALUES: { name: string; price: string; stock: string; unit: ProductUnit } = {
  name: '',
  price: '',
  stock: '',
  unit: 'porsi'
}

function notifyProductRemoved(
  removed: QuickProductItem,
  index: number,
  nextList: QuickProductItem[],
  onChange: (patch: Partial<OnboardingDraft>) => void
) {
  toast('Menu dihapus', {
    description: removed.name,
    action: {
      label: 'Urungkan',
      onClick: () => {
        const restored = [...nextList]
        restored.splice(Math.min(index, restored.length), 0, removed)
        onChange({ quickProducts: restored })
      }
    }
  })
}

function useManualQuickForm(
  draft: OnboardingDraft,
  onChange: (patch: Partial<OnboardingDraft>) => void
) {
  const nameRef = useRef<HTMLInputElement>(null)
  const priceRef = useRef<HTMLInputElement>(null)
  const stockRef = useRef<HTMLInputElement>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [limitError, setLimitError] = useState<string | undefined>()

  const form = useForm({
    defaultValues: DEFAULT_QUICK_VALUES,
    validators: { onChange: quickProductSchema, onSubmit: quickProductSchema },
    onSubmitInvalid: ({ formApi }) => {
      focusFirstInvalidField([
        { id: 'quick-name', errors: formApi.getFieldMeta('name')?.errors ?? [] },
        { id: 'quick-price', errors: formApi.getFieldMeta('price')?.errors ?? [] },
        { id: 'quick-stock', errors: formApi.getFieldMeta('stock')?.errors ?? [] }
      ])
    },
    onSubmit: ({ value }) => {
      if (!editingId && draft.quickProducts.length >= MAX_QUICK_PRODUCTS) {
        setLimitError(`Maksimal ${MAX_QUICK_PRODUCTS} menu dulu, sisanya di dashboard.`)
        return
      }
      const nextItem: QuickProductItem = {
        id: editingId ?? createRandomUuid(),
        name: value.name.trim(),
        price: Math.round(Number(value.price)),
        stock: value.stock.trim() === '' ? 0 : Math.round(Number(value.stock)),
        unit: value.unit
      }
      onChange({
        quickProducts: editingId
          ? draft.quickProducts.map((entry) => (entry.id === editingId ? nextItem : entry))
          : [...draft.quickProducts, nextItem]
      })
      setEditingId(null)
      setLimitError(undefined)
      form.reset(DEFAULT_QUICK_VALUES)
      nameRef.current?.focus()
    }
  })

  function handleReset() {
    setEditingId(null)
    setLimitError(undefined)
    form.reset(DEFAULT_QUICK_VALUES)
  }

  function handleEdit(item: QuickProductItem) {
    setEditingId(item.id)
    setLimitError(undefined)
    form.reset({
      name: item.name,
      price: String(item.price),
      stock: String(item.stock),
      unit: item.unit
    })
    nameRef.current?.focus()
  }

  function handleRemove(id: string) {
    const index = draft.quickProducts.findIndex((entry) => entry.id === id)
    if (index < 0) return
    const nextList = draft.quickProducts.filter((entry) => entry.id !== id)
    onChange({ quickProducts: nextList })
    if (editingId === id) handleReset()
    setLimitError(undefined)
    notifyProductRemoved(draft.quickProducts[index], index, nextList, onChange)
  }

  return {
    form,
    nameRef,
    priceRef,
    stockRef,
    editingId,
    limitError,
    setLimitError,
    handleReset,
    handleEdit,
    handleRemove
  }
}

export function ManualQuickPanel({
  draft,
  onChange
}: {
  draft: OnboardingDraft
  onChange: (patch: Partial<OnboardingDraft>) => void
}) {
  const quick = useManualQuickForm(draft, onChange)
  const showError = (meta: { isBlurred: boolean; errors: readonly unknown[] }) =>
    getFirstFieldError(meta.errors, meta.isBlurred || quick.form.state.submissionAttempts > 0)

  return (
    <Card className="flex flex-col gap-3 rounded-2xl p-4">
      <div className="flex items-center justify-between gap-2 text-[13px]">
        <span className="font-medium text-foreground">
          {quick.editingId ? 'Ubah data menu' : 'Tambahkan menu pertama'}
        </span>
        <span className="type-numeric text-muted-foreground">
          {draft.quickProducts.length}/{MAX_QUICK_PRODUCTS} menu
        </span>
      </div>
      <form
        method="POST"
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          event.stopPropagation()
          void quick.form.handleSubmit()
        }}
        className="flex flex-col gap-3"
      >
        <div className="grid grid-cols-1 gap-3">
          <quick.form.Field name="name">
            {(field) => (
              <QuickNameField
                inputRef={quick.nameRef}
                value={field.state.value}
                error={showError(field.state.meta)}
                onChange={(next) => {
                  quick.setLimitError(undefined)
                  field.handleChange(next)
                }}
                onBlur={field.handleBlur}
              />
            )}
          </quick.form.Field>
          <quick.form.Field name="price">
            {(field) => (
              <QuickPriceField
                inputRef={quick.priceRef}
                value={field.state.value}
                error={showError(field.state.meta)}
                onChange={(next) => {
                  quick.setLimitError(undefined)
                  field.handleChange(next)
                }}
                onBlur={field.handleBlur}
              />
            )}
          </quick.form.Field>
          <quick.form.Field name="stock">
            {(field) => (
              <QuickStockField
                inputRef={quick.stockRef}
                value={field.state.value}
                error={showError(field.state.meta)}
                onChange={(next) => {
                  quick.setLimitError(undefined)
                  field.handleChange(next)
                }}
                onBlur={field.handleBlur}
              />
            )}
          </quick.form.Field>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <quick.form.Field name="unit">
            {(field) => <UnitSelector value={field.state.value} onChange={field.handleChange} />}
          </quick.form.Field>
          <div className="flex items-center gap-2">
            {quick.editingId && (
              <Button type="button" variant="ghost" onClick={quick.handleReset}>
                Batal
              </Button>
            )}
            <Button type="submit" variant="outline" size="default">
              {quick.editingId ? (
                <CheckCircleIcon weight="duotone" data-icon="inline-start" aria-hidden="true" />
              ) : (
                <PlusIcon weight="duotone" data-icon="inline-start" aria-hidden="true" />
              )}
              <span>{quick.editingId ? 'Simpan perubahan' : 'Tambah menu'}</span>
            </Button>
          </div>
        </div>
      </form>
      {quick.limitError && <FieldError className="ui-reveal-enter">{quick.limitError}</FieldError>}
      <QuickProductList
        items={draft.quickProducts}
        onEdit={quick.handleEdit}
        onRemove={quick.handleRemove}
      />
    </Card>
  )
}
