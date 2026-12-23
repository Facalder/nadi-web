'use client'

import { useEffect, useState, type RefObject } from 'react'
import { useForm } from '@tanstack/react-form'
import { CheckIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { getFirstFieldError } from '@/lib/form-helpers'
import {
  BUSINESS_TYPE_LABELS,
  formatTimezoneLabel,
  TIMEZONE_OPTIONS
} from '@/features/onboarding/components/onboarding-preview'
import type { OnboardingDraft } from '@/features/onboarding/types'
import { createWorkspaceFormSchema } from '@/shared/auth-schemas'
import { BUSINESS_TYPES } from '@/shared/enums'
import { cn } from 'cn'

function BusinessPrefsEditor({
  draft,
  onChange
}: {
  draft: OnboardingDraft
  onChange: (patch: Partial<OnboardingDraft>) => void
}) {
  return (
    <div className="flex flex-col gap-4 border-t border-border bg-popover/60 px-4 py-4">
      <div className="flex flex-col gap-2">
        <span id="prefs-business-label" className="text-[13px] font-medium text-foreground">
          Jenis usaha
        </span>
        <div
          role="radiogroup"
          aria-labelledby="prefs-business-label"
          className="flex flex-wrap gap-2"
        >
          {BUSINESS_TYPES.map((type) => {
            const active = draft.businessType === type
            return (
              <button
                key={type}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onChange({ businessType: type })}
                className={cn(
                  'inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm transition-[color,background-color,border-color,transform] duration-150 ease-[var(--ease-spring)] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 active:duration-75 active:scale-[0.98]',
                  active
                    ? 'border-primary/60 bg-primary/[0.08] font-semibold text-primary dark:bg-primary/20 dark:text-[#7daeff]'
                    : 'border-border bg-popover font-medium text-foreground hover:border-foreground/20'
                )}
              >
                {active && (
                  <CheckIcon weight="bold" className="size-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>{BUSINESS_TYPE_LABELS[type]}</span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <span id="prefs-timezone-label" className="text-[13px] font-medium text-foreground">
          Zona waktu otomatis
        </span>
        <div
          role="radiogroup"
          aria-labelledby="prefs-timezone-label"
          className="grid grid-cols-3 gap-2"
        >
          {TIMEZONE_OPTIONS.map((tz) => {
            const active = draft.timezone === tz.value
            return (
              <button
                key={tz.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onChange({ timezone: tz.value })}
                className={cn(
                  'flex min-h-12 flex-col items-center justify-center rounded-lg border px-2 py-1.5 text-center leading-tight transition-[color,background-color,border-color,transform] duration-150 ease-[var(--ease-spring)] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 active:duration-75 active:scale-[0.98] sm:min-h-9 sm:flex-row sm:gap-1.5 sm:py-0',
                  active
                    ? 'border-primary/60 bg-primary/[0.08] font-semibold text-primary dark:bg-primary/20 dark:text-[#7daeff]'
                    : 'border-border bg-popover text-foreground hover:border-foreground/20'
                )}
              >
                <span className="text-sm font-semibold">{tz.short}</span>
                <span className="text-[13px] opacity-75">{tz.city}</span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function IdentityNameForm({
  draft,
  inputRef,
  onChange,
  onSubmit
}: {
  draft: OnboardingDraft
  inputRef: RefObject<HTMLInputElement | null>
  onChange: (patch: Partial<OnboardingDraft>) => void
  onSubmit: () => void
}) {
  const form = useForm({
    defaultValues: {
      name: draft.workspaceName,
      businessType: draft.businessType,
      timezone: draft.timezone
    },
    validators: { onBlur: createWorkspaceFormSchema, onSubmit: createWorkspaceFormSchema },
    onSubmitInvalid: () => {
      inputRef.current?.focus()
    },
    onSubmit: () => {
      onSubmit()
    }
  })

  useEffect(() => {
    if (form.getFieldValue('name') !== draft.workspaceName) {
      form.setFieldValue('name', draft.workspaceName)
    }
    if (form.getFieldValue('businessType') !== draft.businessType) {
      form.setFieldValue('businessType', draft.businessType)
    }
    if (form.getFieldValue('timezone') !== draft.timezone) {
      form.setFieldValue('timezone', draft.timezone)
    }
  }, [draft.businessType, draft.timezone, draft.workspaceName, form])

  return (
    <form
      id="onboarding-identity-form"
      method="POST"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        event.stopPropagation()
        void form.handleSubmit()
      }}
    >
      <form.Field name="name">
        {(field) => {
          const nameError = getFirstFieldError(
            field.state.meta.errors,
            field.state.meta.isBlurred || form.state.submissionAttempts > 0
          )
          return (
            <Field data-invalid={nameError ? 'true' : undefined}>
              <FieldLabel htmlFor="workspace-name">Nama toko</FieldLabel>
              <Input
                ref={inputRef}
                id="workspace-name"
                name="workspaceName"
                type="text"
                size="lg"
                autoComplete="organization"
                enterKeyHint="next"
                placeholder="Contoh: Kopi Sudut Senja…"
                required
                value={field.state.value}
                aria-invalid={nameError ? 'true' : undefined}
                aria-describedby={nameError ? 'workspace-name-error' : 'workspace-name-desc'}
                onChange={(event) => {
                  const nextValue = event.target.value
                  field.handleChange(nextValue)
                  onChange({ workspaceName: nextValue })
                }}
                onBlur={field.handleBlur}
              />
              <FieldDescription id="workspace-name-desc">
                Nama ini akan tampil di struk belanja dan laporan harian.
              </FieldDescription>
              {nameError && (
                <FieldError id="workspace-name-error" className="ui-reveal-enter">
                  {nameError}
                </FieldError>
              )}
            </Field>
          )
        }}
      </form.Field>
    </form>
  )
}

export function IdentityStep({
  draft,
  inputRef,
  onChange,
  onSubmit
}: {
  draft: OnboardingDraft
  inputRef: RefObject<HTMLInputElement | null>
  onChange: (patch: Partial<OnboardingDraft>) => void
  onSubmit: () => void
}) {
  const [editingPrefs, setEditingPrefs] = useState(false)

  return (
    <div className="flex flex-col gap-5">
      <IdentityNameForm draft={draft} inputRef={inputRef} onChange={onChange} onSubmit={onSubmit} />

      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
            <span className="truncate font-semibold text-foreground">
              {BUSINESS_TYPE_LABELS[draft.businessType]}
            </span>
            <span aria-hidden="true" className="text-muted-foreground">
              ·
            </span>
            <span className="text-muted-foreground">{formatTimezoneLabel(draft.timezone)}</span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-expanded={editingPrefs}
            onClick={() => setEditingPrefs((current) => !current)}
          >
            {editingPrefs ? 'Selesai' : 'Ubah'}
          </Button>
        </div>

        <div
          data-open={editingPrefs ? 'true' : 'false'}
          aria-hidden={!editingPrefs}
          inert={!editingPrefs}
          className="group grid transition-[grid-template-rows,opacity] duration-280 ease-[var(--ease-fluid)] data-[open=false]:grid-rows-[0fr] data-[open=false]:opacity-0 data-[open=true]:grid-rows-[1fr] data-[open=true]:opacity-100"
        >
          <div className="min-h-0 overflow-hidden">
            <div className="motion-safe-shift transition-transform duration-280 ease-[var(--ease-fluid)] group-data-[open=false]:-translate-y-1.5 group-data-[open=true]:translate-y-0">
              <BusinessPrefsEditor draft={draft} onChange={onChange} />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
