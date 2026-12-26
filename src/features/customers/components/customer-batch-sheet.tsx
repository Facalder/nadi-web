'use client'

import { useEffect } from 'react'
import { useForm, useStore } from '@tanstack/react-form'
import { z } from 'zod'
import { FormSheetFrame } from '@/components/layout/form-sheet-frame'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldError } from '@/components/ui/field'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { cn } from 'cn'
import { getFirstFieldError } from '@/lib/form-helpers'
import type { CustomerBatchActionInput } from '@/shared/batch-schemas'
import { CUSTOMER_SEGMENTS, type CustomerSegment } from '@/shared/enums'
import { CUSTOMER_SEGMENT_LABELS } from '@/shared/format'

type CustomerPatch = Extract<CustomerBatchActionInput, { action: 'update' }>['patch']

const customerBatchFormSchema = z
  .object({
    applySegment: z.boolean(),
    segmentTag: z.enum(CUSTOMER_SEGMENTS),
    applyDoNotContact: z.boolean(),
    doNotContact: z.enum(['allow', 'block'])
  })
  .superRefine((val, ctx) => {
    if (!val.applySegment && !val.applyDoNotContact) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['applySegment'],
        message: 'Centang minimal satu kolom yang ingin diubah.'
      })
    }
  })

function useCustomerBatchForm(
  onSubmit: (patch: CustomerPatch) => Promise<void>,
  onClose: () => void
) {
  return useForm({
    defaultValues: {
      applySegment: true,
      segmentTag: 'regular' as CustomerSegment,
      applyDoNotContact: false,
      doNotContact: 'allow' as 'allow' | 'block'
    },
    validators: { onSubmit: customerBatchFormSchema },
    onSubmit: async ({ value }) => {
      const patch: CustomerPatch = {}
      if (value.applySegment) patch.segmentTag = value.segmentTag
      if (value.applyDoNotContact) patch.doNotContact = value.doNotContact === 'block'
      await onSubmit(patch)
      onClose()
    }
  })
}

function CustomerBatchFields({
  form,
  applySegment,
  applyDoNotContact,
  submitted
}: {
  form: ReturnType<typeof useCustomerBatchForm>
  applySegment: boolean
  applyDoNotContact: boolean
  submitted: boolean
}) {
  return (
    <>
      <form.Field name="applySegment">
        {(toggle) => {
          const err = getFirstFieldError(toggle.state.meta.errors, submitted)
          return (
            <Card
              size="sm"
              className={cn(
                'gap-3 px-3.5 py-3 transition-[border-color,background-color,box-shadow] duration-150',
                applySegment &&
                  'border-primary/45 bg-primary/[0.04] dark:border-primary/55 dark:bg-primary/10'
              )}
            >
              <Field data-invalid={Boolean(err)} className="gap-2.5">
                <Label className="flex min-h-6 cursor-pointer items-center gap-2.5 text-sm font-medium">
                  <Checkbox
                    checked={toggle.state.value}
                    onCheckedChange={(next) => toggle.handleChange(Boolean(next))}
                  />
                  <span>Ubah kelompok pelanggan</span>
                </Label>
                {applySegment && (
                  <form.Field name="segmentTag">
                    {(field) => (
                      <Select
                        value={field.state.value}
                        onValueChange={(v) => v && field.handleChange(v as CustomerSegment)}
                      >
                        <SelectTrigger aria-label="Kelompok pelanggan" className="w-full">
                          <SelectValue>{CUSTOMER_SEGMENT_LABELS[field.state.value]}</SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            {CUSTOMER_SEGMENTS.map((segment) => (
                              <SelectItem key={segment} value={segment}>
                                {CUSTOMER_SEGMENT_LABELS[segment]}
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    )}
                  </form.Field>
                )}
                {err && <FieldError>{err}</FieldError>}
              </Field>
            </Card>
          )
        }}
      </form.Field>
      <form.Field name="applyDoNotContact">
        {(toggle) => (
          <Card
            size="sm"
            className={cn(
              'gap-3 px-3.5 py-3 transition-[border-color,background-color,box-shadow] duration-150',
              applyDoNotContact &&
                'border-primary/45 bg-primary/[0.04] dark:border-primary/55 dark:bg-primary/10'
            )}
          >
            <Field className="gap-2.5">
              <Label className="flex min-h-6 cursor-pointer items-center gap-2.5 text-sm font-medium">
                <Checkbox
                  checked={toggle.state.value}
                  onCheckedChange={(next) => toggle.handleChange(Boolean(next))}
                />
                <span>Ubah izin kirim pesan</span>
              </Label>
              {applyDoNotContact && (
                <form.Field name="doNotContact">
                  {(field) => (
                    <Select
                      value={field.state.value}
                      onValueChange={(v) => v && field.handleChange(v as 'allow' | 'block')}
                    >
                      <SelectTrigger aria-label="Izin kirim pesan" className="w-full">
                        <SelectValue>
                          {field.state.value === 'block'
                            ? 'Jangan hubungi'
                            : 'Boleh dikirimi pesan'}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          <SelectItem value="allow">Boleh dikirimi pesan</SelectItem>
                          <SelectItem value="block">Jangan hubungi</SelectItem>
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  )}
                </form.Field>
              )}
            </Field>
          </Card>
        )}
      </form.Field>
    </>
  )
}

export function CustomerBatchSheet({
  open,
  onOpenChange,
  selectedCount,
  pending,
  onSubmit
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  selectedCount: number
  pending: boolean
  onSubmit: (patch: CustomerPatch) => Promise<void>
}) {
  const form = useCustomerBatchForm(onSubmit, () => onOpenChange(false))
  useEffect(() => {
    if (!open) return
    form.reset({
      applySegment: true,
      segmentTag: 'regular',
      applyDoNotContact: false,
      doNotContact: 'allow'
    })
  }, [open, form])
  const state = useStore(form.store, (s) => ({
    applySegment: s.values.applySegment,
    applyDoNotContact: s.values.applyDoNotContact,
    submitted: s.submissionAttempts > 0
  }))
  return (
    <FormSheetFrame
      open={open}
      onOpenChange={onOpenChange}
      form={form}
      title={`Ubah ${selectedCount} pelanggan sekaligus`}
      description="Centang hanya bagian yang ingin diperbarui untuk pelanggan terpilih."
      submitLabel={`Terapkan ke ${selectedCount} pelanggan`}
      pending={pending}
    >
      <CustomerBatchFields
        form={form}
        applySegment={state.applySegment}
        applyDoNotContact={state.applyDoNotContact}
        submitted={state.submitted}
      />
    </FormSheetFrame>
  )
}
