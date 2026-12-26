'use client'

import { NumberStepperField } from '@/components/layout/number-stepper-field'
import { getFirstFieldError } from '@/lib/form-helpers'
import type { WorkspaceFormApi } from './workspace-profile-form'

const RATE_FIELDS = {
  taxRateBps: {
    label: 'Pajak (%)',
    placeholder: '10…',
    description: 'Isi 0 jika tidak memungut. Cek tarif resminya ke pemda setempat.'
  },
  serviceRateBps: {
    label: 'Biaya layanan (%)',
    placeholder: '5…',
    description: 'Hanya untuk pesanan makan di tempat.'
  }
} as const

export function WorkspaceRateField({
  form,
  name,
  disabled
}: {
  form: WorkspaceFormApi
  name: keyof typeof RATE_FIELDS
  disabled: boolean
}) {
  return (
    <form.Field name={name}>
      {(field) => {
        const parsed = Number(field.state.value.replace(',', '.'))
        return (
          <NumberStepperField
            {...RATE_FIELDS[name]}
            id={`ws-${name}`}
            name={name}
            min={0}
            max={30}
            step={0.5}
            format={{ maximumFractionDigits: 2 }}
            disabled={disabled}
            value={field.state.value.trim() === '' || Number.isNaN(parsed) ? null : parsed}
            error={getFirstFieldError(
              field.state.meta.errors,
              field.state.meta.isBlurred || form.state.submissionAttempts > 0
            )}
            onBlur={field.handleBlur}
            onValueChange={(next) =>
              field.handleChange(next === null ? '' : String(next).replace('.', ','))
            }
          />
        )
      }}
    </form.Field>
  )
}
