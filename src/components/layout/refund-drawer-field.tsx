'use client'

import { WarningIcon } from '@phosphor-icons/react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldLabel } from '@/components/ui/field'

export function RefundOutsideDrawerField({
  id,
  checked,
  onCheckedChange
}: {
  id: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
}) {
  return (
    <div className="flex flex-col gap-3">
      <Alert variant="warning" role="alert">
        <WarningIcon aria-hidden="true" />
        <AlertTitle>Shift penjualan ini sudah ditutup</AlertTitle>
        <AlertDescription>
          Buka shift dulu supaya pengembalian tercatat di lacimu, atau centang di bawah bila uangnya
          bukan dari laci.
        </AlertDescription>
      </Alert>
      <Field orientation="horizontal">
        <Checkbox
          id={id}
          name="refundOutsideDrawer"
          checked={checked}
          onCheckedChange={(next) => onCheckedChange(next === true)}
        />
        <FieldLabel htmlFor={id}>Uang dikembalikan di luar laci</FieldLabel>
      </Field>
    </div>
  )
}
