'use client'

import { useForm } from '@tanstack/react-form'
import type { ReactNode } from 'react'
import { RupiahField } from '@/components/layout/rupiah-input'
import { Button } from '@/components/ui/button'
import { DialogBody, DialogFooter } from '@/components/ui/dialog'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Textarea } from '@/components/ui/textarea'
import { getFirstFieldError } from '@/lib/form-helpers'
import {
  messageEditFormSchema,
  orderEditFormSchema,
  priceEditFormSchema,
  promoEditFormSchema
} from '@/shared/ops-schemas'
import type { ProposalItem } from '../types'
import { NumberField } from './edit-proposal-fields'
import { readNumber, readOrderLines, readText, unitLabel } from './proposal-payload'

export type EditFormProps = {
  item: ProposalItem
  pending: boolean
  onCancel: () => void
  onSave: (modifiedPayload: Record<string, unknown>) => void
}

function EditFormShell({
  pending,
  onCancel,
  onSubmit,
  children
}: {
  pending: boolean
  onCancel: () => void
  onSubmit: () => void
  children: ReactNode
}) {
  return (
    <form
      method="POST"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        event.stopPropagation()
        onSubmit()
      }}
      className="flex min-h-0 flex-1 flex-col"
    >
      <DialogBody>
        <FieldGroup>{children}</FieldGroup>
      </DialogBody>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Batal
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? 'Menyimpan…' : 'Simpan dan Setujui'}
        </Button>
      </DialogFooter>
    </form>
  )
}

export function OrderEditForm({ item, pending, onCancel, onSave }: EditFormProps) {
  const form = useForm({
    defaultValues: { items: readOrderLines(item.proposedPayload) },
    validators: { onSubmit: orderEditFormSchema },
    onSubmit: ({ value }) => onSave({ items: value.items })
  })
  return (
    <EditFormShell pending={pending} onCancel={onCancel} onSubmit={() => void form.handleSubmit()}>
      {form.state.values.items.map((line, index) => (
        <div key={line.productId} className="grid grid-cols-1 gap-3">
          <form.Field name={`items[${index}].qtyOrdered`}>
            {(field) => (
              <NumberField
                id={`qty-${index}`}
                label={`${line.productName} (${unitLabel(line.unit)})`}
                value={field.state.value}
                error={getFirstFieldError(field.state.meta.errors, true)}
                onValueChange={field.handleChange}
              />
            )}
          </form.Field>
          <form.Field name={`items[${index}].unitCostIdr`}>
            {(field) => (
              <RupiahField
                id={`cost-${index}`}
                name={`cost-${index}`}
                label="Harga beli satuan"
                placeholder="Harga beli…"
                value={field.state.value}
                error={getFirstFieldError(field.state.meta.errors, true)}
                onValueChange={(next) => field.handleChange(next ?? 0)}
              />
            )}
          </form.Field>
        </div>
      ))}
    </EditFormShell>
  )
}

export function PriceEditForm({ item, pending, onCancel, onSave }: EditFormProps) {
  const form = useForm({
    defaultValues: { newSellPriceIdr: readNumber(item.proposedPayload.newSellPriceIdr) },
    validators: { onSubmit: priceEditFormSchema },
    onSubmit: ({ value }) => onSave(value)
  })
  return (
    <EditFormShell pending={pending} onCancel={onCancel} onSubmit={() => void form.handleSubmit()}>
      <form.Field name="newSellPriceIdr">
        {(field) => (
          <RupiahField
            id="new-price"
            name="newSellPriceIdr"
            label="Harga baru"
            placeholder="Harga jual…"
            description="Paling banyak berubah 20% dan tidak di bawah harga modal."
            value={field.state.value}
            error={getFirstFieldError(field.state.meta.errors, true)}
            onValueChange={(next) => field.handleChange(next ?? 0)}
          />
        )}
      </form.Field>
    </EditFormShell>
  )
}

export function PromoEditForm({ item, pending, onCancel, onSave }: EditFormProps) {
  const form = useForm({
    defaultValues: {
      discountValue: readNumber(item.proposedPayload.discountValue),
      durationDays: readNumber(item.proposedPayload.durationDays) || 7
    },
    validators: { onSubmit: promoEditFormSchema },
    onSubmit: ({ value }) => onSave(value)
  })
  return (
    <EditFormShell pending={pending} onCancel={onCancel} onSubmit={() => void form.handleSubmit()}>
      <form.Field name="discountValue">
        {(field) => (
          <NumberField
            id="discount"
            label={
              item.proposedPayload.promoType === 'fixed_amount' ? 'Potongan (Rp)' : 'Diskon (%)'
            }
            value={field.state.value}
            error={getFirstFieldError(field.state.meta.errors, true)}
            onValueChange={field.handleChange}
          />
        )}
      </form.Field>
      <form.Field name="durationDays">
        {(field) => (
          <NumberField
            id="duration"
            label="Berlaku (hari)"
            value={field.state.value}
            error={getFirstFieldError(field.state.meta.errors, true)}
            onValueChange={field.handleChange}
          />
        )}
      </form.Field>
    </EditFormShell>
  )
}

export function MessageEditForm({ item, pending, onCancel, onSave }: EditFormProps) {
  const form = useForm({
    defaultValues: { messageTemplate: readText(item.proposedPayload.messageTemplate) },
    validators: { onSubmit: messageEditFormSchema },
    onSubmit: ({ value }) => onSave(value)
  })
  return (
    <EditFormShell pending={pending} onCancel={onCancel} onSubmit={() => void form.handleSubmit()}>
      <form.Field name="messageTemplate">
        {(field) => {
          const error = getFirstFieldError(field.state.meta.errors, true)
          return (
            <Field data-invalid={Boolean(error)}>
              <FieldLabel htmlFor="message-template">
                Pesan ({'{nama}'} diganti nama pelanggan)
              </FieldLabel>
              <Textarea
                id="message-template"
                name="messageTemplate"
                autoComplete="off"
                placeholder="Halo Kak {nama}…"
                value={field.state.value}
                onChange={(event) => field.handleChange(event.target.value)}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'message-template-error' : undefined}
              />
              {error && <FieldError id="message-template-error">{error}</FieldError>}
            </Field>
          )
        }}
      </form.Field>
    </EditFormShell>
  )
}
