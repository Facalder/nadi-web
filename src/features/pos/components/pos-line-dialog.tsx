'use client'

import { Label } from '@/components/ui/label'
import { useMemo } from 'react'
import { useForm } from '@tanstack/react-form'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Field, FieldError, FieldLabel, FieldSet, FieldLegend } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { getFirstFieldError } from '@/lib/form-helpers'
import { formatIdr } from '@/shared/format'
import type {
  PosCartLine,
  PosLineSelection,
  PosMenuOption,
  PosOptionGroup,
  PosProductItem
} from '../types'

export type PosLineTarget = { product: PosProductItem; line: PosCartLine | null }

const isAvailable = (option: PosMenuOption) => option.isActive && option.availableQty !== 0

function describeRule({ minSelect, maxSelect }: PosOptionGroup): string {
  if (minSelect === maxSelect) return `Wajib, pilih ${minSelect}`
  return minSelect === 0 ? `Opsional, maksimal ${maxSelect}` : `Pilih ${minSelect}–${maxSelect}`
}

function buildSelectionSchema(groups: readonly PosOptionGroup[]) {
  return z.object({
    selected: z.record(z.string(), z.array(z.string())).superRefine((selected, ctx) => {
      for (const group of groups) {
        const count = selected[group.id]?.length ?? 0
        if (count >= group.minSelect && count <= group.maxSelect) continue
        ctx.addIssue({
          code: 'custom',
          path: [group.id],
          message: `${group.name}: pilih ${count < group.minSelect ? 'minimal' : 'maksimal'} ${count < group.minSelect ? group.minSelect : group.maxSelect}.`
        })
      }
    }),
    note: z.string().max(120)
  })
}

function buildDefaults(target: PosLineTarget, groups: readonly PosOptionGroup[]) {
  const chosen = new Set(target.line?.options.map((option) => option.id))
  const selected: Record<string, string[]> = {}
  for (const group of groups) {
    const usable = group.options.filter(isAvailable)
    const isSingle = group.minSelect === 1 && group.maxSelect === 1
    selected[group.id] = (
      target.line
        ? usable.filter((option) => chosen.has(option.id))
        : usable.slice(0, isSingle ? 1 : 0)
    ).map((option) => option.id)
  }
  return { selected, note: target.line?.note ?? '' }
}

function OptionGroupChoices({
  group,
  value,
  error,
  onChange
}: {
  group: PosOptionGroup
  value: readonly string[]
  error?: string
  onChange: (next: string[]) => void
}) {
  const isSingle = group.minSelect === 1 && group.maxSelect === 1
  const legendId = `legend-${group.id}`
  const rows = group.options
    .filter((option) => option.isActive)
    .map((option) => {
      const id = `option-${option.id}`
      const checked = value.includes(option.id)
      const isFull = !checked && group.maxSelect > 1 && value.length >= group.maxSelect
      const disabled = !isAvailable(option) || isFull
      return (
        <Label
          key={option.id}
          htmlFor={id}
          className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-border px-3 py-2 has-data-checked:border-primary has-data-checked:bg-primary/5 has-data-disabled:cursor-not-allowed has-data-disabled:opacity-55 font-normal leading-snug"
        >
          {isSingle ? (
            <RadioGroupItem id={id} value={option.id} disabled={disabled} />
          ) : (
            <Checkbox
              id={id}
              name={`group-${group.id}`}
              checked={checked}
              disabled={disabled}
              onCheckedChange={(next) =>
                onChange(
                  next
                    ? [...(group.maxSelect === 1 ? [] : value), option.id]
                    : value.filter((optionId) => optionId !== option.id)
                )
              }
            />
          )}
          <span className="min-w-0 flex-1 break-words">{option.name}</span>
          <span className="type-numeric text-muted-foreground">
            {isAvailable(option)
              ? option.priceDeltaIdr > 0 && `+${formatIdr(option.priceDeltaIdr)}`
              : 'Habis'}
          </span>
        </Label>
      )
    })
  return (
    <FieldSet className="flex flex-col gap-2">
      <FieldLegend variant="label" id={legendId} className="mb-2 text-sm font-medium">
        {group.name}{' '}
        <span className="font-normal text-muted-foreground">({describeRule(group)})</span>
      </FieldLegend>
      {isSingle ? (
        <RadioGroup
          aria-labelledby={legendId}
          name={`group-${group.id}`}
          value={value[0] ?? ''}
          onValueChange={(next) => onChange([String(next)])}
          className="gap-2"
        >
          {rows}
        </RadioGroup>
      ) : (
        rows
      )}
      {error && <FieldError>{error}</FieldError>}
    </FieldSet>
  )
}

function PosLineForm({
  target,
  groups,
  onSubmit
}: {
  target: PosLineTarget
  groups: readonly PosOptionGroup[]
  onSubmit: (selection: PosLineSelection) => void
}) {
  const schema = useMemo(() => buildSelectionSchema(groups), [groups])
  const pickOptions = (selected: Record<string, string[]>) =>
    groups.flatMap((group) =>
      group.options.filter((option) => selected[group.id]?.includes(option.id))
    )
  const form = useForm({
    defaultValues: buildDefaults(target, groups),
    validators: { onSubmit: schema },
    onSubmit: ({ value }) =>
      onSubmit({ options: pickOptions(value.selected), note: value.note.trim() || null })
  })
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        void form.handleSubmit()
      }}
      className="flex min-h-0 flex-col"
    >
      <div className="relative flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 pb-5">
        {groups.map((group) => (
          <form.Field key={group.id} name={`selected.${group.id}`}>
            {(field) => (
              <OptionGroupChoices
                group={group}
                value={field.state.value ?? []}
                error={getFirstFieldError(field.state.meta.errors, true)}
                onChange={field.handleChange}
              />
            )}
          </form.Field>
        ))}
        <form.Field name="note">
          {(field) => (
            <Field>
              <FieldLabel htmlFor="line-note">Catatan untuk dapur (opsional)</FieldLabel>
              <Input
                id="line-note"
                name="note"
                autoComplete="off"
                maxLength={120}
                placeholder="Tanpa es…"
                value={field.state.value}
                onChange={(e) => field.handleChange(e.target.value)}
              />
            </Field>
          )}
        </form.Field>
      </div>
      <DialogFooter>
        <form.Subscribe selector={(state) => state.values.selected}>
          {(selected) => (
            <Button type="submit" className="w-full">
              {target.line ? 'Simpan' : 'Tambah'} ·{' '}
              {formatIdr(
                pickOptions(selected).reduce(
                  (sum, option) => sum + option.priceDeltaIdr,
                  target.product.sellPriceIdr
                )
              )}
            </Button>
          )}
        </form.Subscribe>
      </DialogFooter>
    </form>
  )
}

export function PosLineDialog({
  target,
  optionGroups,
  onClose,
  onSubmit
}: {
  target: PosLineTarget | null
  optionGroups: readonly PosOptionGroup[]
  onClose: () => void
  onSubmit: (target: PosLineTarget, selection: PosLineSelection) => void
}) {
  const groups = useMemo(
    () =>
      (target?.product.optionGroupIds ?? []).flatMap((id) =>
        optionGroups.filter((group) => group.id === id)
      ),
    [target, optionGroups]
  )
  return (
    <Dialog open={Boolean(target)} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="overflow-hidden">
        <DialogHeader>
          <DialogTitle>{target?.product.name}</DialogTitle>
          <DialogDescription>
            {groups.length > 0 ? 'Atur pilihan pesanan ini.' : 'Tambahkan catatan untuk menu ini.'}
          </DialogDescription>
        </DialogHeader>
        {target && (
          <PosLineForm
            key={target.line?.key ?? target.product.id}
            target={target}
            groups={groups}
            onSubmit={(selection) => {
              onSubmit(target, selection)
              onClose()
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
