'use client'

import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Card } from '@/components/ui/card'
import { useEffect, useState, type RefObject } from 'react'
import { useForm } from '@tanstack/react-form'
import { CheckIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { getFirstFieldError } from '@/lib/form-helpers'
import {
  formatTimezoneLabel,
  TIMEZONE_OPTIONS
} from '@/features/onboarding/components/onboarding-preview'
import { BusinessTypeLabelField } from '@/components/layout/create-workspace-fields'
import type { OnboardingDraft } from '@/features/onboarding/types'
import { createWorkspaceFormSchema } from '@/shared/auth-schemas'
import { BUSINESS_TYPES } from '@/shared/enums'
import { BUSINESS_TYPE_LABELS, formatBusinessType } from '@/shared/format'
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
        <ToggleGroup
          aria-labelledby="prefs-business-label"
          value={[draft.businessType]}
          onValueChange={(next) => {
            const picked = next[0] as typeof draft.businessType | undefined
            if (picked) ((businessType) => onChange({ businessType }))(picked)
          }}
          className="flex w-full flex-wrap gap-2"
        >
          {BUSINESS_TYPES.map((type) => {
            const active = draft.businessType === type
            return (
              <ToggleGroupItem
                key={type}
                value={type}
                className={cn(
                  'h-auto whitespace-normal font-normal inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm transition-[color,background-color,border-color,transform] duration-150 ease-[var(--ease-spring)] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 active:duration-75 active:scale-[0.98]',
                  active
                    ? 'border-primary/60 bg-primary/[0.08] font-semibold text-primary aria-pressed:bg-primary/[0.08] aria-pressed:text-primary data-pressed:bg-primary/[0.08] data-pressed:text-primary dark:bg-primary/20 dark:text-[#7daeff] dark:aria-pressed:text-[#7daeff] dark:data-pressed:text-[#7daeff]'
                    : 'border-border bg-popover font-medium text-foreground hover:border-foreground/20'
                )}
              >
                {active && (
                  <CheckIcon weight="bold" className="size-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>{BUSINESS_TYPE_LABELS[type]}</span>
              </ToggleGroupItem>
            )
          })}
        </ToggleGroup>
      </div>

      <div className="flex flex-col gap-2">
        <span id="prefs-timezone-label" className="text-[13px] font-medium text-foreground">
          Zona waktu otomatis
        </span>
        <ToggleGroup
          aria-labelledby="prefs-timezone-label"
          value={[draft.timezone]}
          onValueChange={(next) => {
            const picked = next[0] as typeof draft.timezone | undefined
            if (picked) ((timezone) => onChange({ timezone }))(picked)
          }}
          className="grid w-full grid-cols-3 gap-2"
        >
          {TIMEZONE_OPTIONS.map((tz) => {
            const active = draft.timezone === tz.value
            return (
              <ToggleGroupItem
                key={tz.value}
                value={tz.value}
                className={cn(
                  'h-auto whitespace-normal font-normal flex min-h-12 flex-col items-center justify-center rounded-lg border px-2 py-1.5 text-center leading-tight transition-[color,background-color,border-color,transform] duration-150 ease-[var(--ease-spring)] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 active:duration-75 active:scale-[0.98] sm:min-h-9 sm:flex-row sm:gap-1.5 sm:py-0',
                  active
                    ? 'border-primary/60 bg-primary/[0.08] font-semibold text-primary aria-pressed:bg-primary/[0.08] aria-pressed:text-primary data-pressed:bg-primary/[0.08] data-pressed:text-primary dark:bg-primary/20 dark:text-[#7daeff] dark:aria-pressed:text-[#7daeff] dark:data-pressed:text-[#7daeff]'
                    : 'border-border bg-popover text-foreground hover:border-foreground/20'
                )}
              >
                <span className="text-sm font-semibold">{tz.short}</span>
                <span className="text-[13px] opacity-75">{tz.city}</span>
              </ToggleGroupItem>
            )
          })}
        </ToggleGroup>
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
      businessTypeLabel: draft.businessTypeLabel,
      timezone: draft.timezone
    },
    validators: { onChange: createWorkspaceFormSchema, onSubmit: createWorkspaceFormSchema },
    onSubmitInvalid: ({ formApi }) => {
      const nameInvalid = (formApi.getFieldMeta('name')?.errors.length ?? 0) > 0
      if (nameInvalid) inputRef.current?.focus()
      else document.getElementById('workspace-business-label')?.focus()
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
    if (form.getFieldValue('businessTypeLabel') !== draft.businessTypeLabel) {
      form.setFieldValue('businessTypeLabel', draft.businessTypeLabel)
    }
    if (form.getFieldValue('timezone') !== draft.timezone) {
      form.setFieldValue('timezone', draft.timezone)
    }
  }, [draft.businessType, draft.businessTypeLabel, draft.timezone, draft.workspaceName, form])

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
      {draft.businessType === 'other_fnb' && (
        <form.Field name="businessTypeLabel">
          {(field) => (
            <div className="ui-reveal-enter pt-4">
              <BusinessTypeLabelField
                id="workspace-business-label"
                value={field.state.value}
                error={getFirstFieldError(
                  field.state.meta.errors,
                  field.state.meta.isBlurred || form.state.submissionAttempts > 0
                )}
                onBlur={field.handleBlur}
                onChange={(businessTypeLabel) => {
                  field.handleChange(businessTypeLabel)
                  onChange({ businessTypeLabel })
                }}
              />
            </div>
          )}
        </form.Field>
      )}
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

      <Card className="overflow-hidden rounded-2xl block gap-0 py-0">
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
            <span className="truncate font-semibold text-foreground">
              {formatBusinessType(draft.businessType, draft.businessTypeLabel)}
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
      </Card>
    </div>
  )
}
