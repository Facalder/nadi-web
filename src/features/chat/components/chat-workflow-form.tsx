'use client'

import { useEffect } from 'react'
import { ArrowLeftIcon, CheckIcon } from '@phosphor-icons/react'
import { useForm, useStore } from '@tanstack/react-form'
import { NumberStepperField } from '@/components/layout/number-stepper-field'
import { RupiahInput } from '@/components/layout/rupiah-input'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Textarea } from '@/components/ui/textarea'
import { removeDraft, writeDraftJson } from '@/lib/draft-storage'
import { getFirstFieldError } from '@/lib/form-helpers'
import {
  CHAT_WORKFLOW_ACTION_VALUES,
  CHAT_WORKFLOW_TRIGGER_VALUES,
  createWorkflowFormSchema,
  WORKFLOW_ACTION_LABELS,
  WORKFLOW_OUTPUT_CHANNEL_LABELS,
  WORKFLOW_OUTPUT_CHANNELS,
  WORKFLOW_TRIGGER_LABELS
} from '@/shared/chat-schemas'
import type { ChatWorkflow, CreateWorkflowPayload } from '../types'
import { WorkflowAdvancedSection } from './chat-workflow-advanced-fields'
import {
  buildWorkflowPayload,
  DayOfWeekPicker,
  resolveInitialWorkflowValues,
  WorkflowSelectField,
  type WorkflowFormValues
} from './chat-workflow-form-fields'

type NewWorkflowCardProps = {
  workspaceId?: string
  editing?: ChatWorkflow | null
  pending: boolean
  onSave: (payload: CreateWorkflowPayload) => Promise<unknown>
  onCancel: () => void
}

function WorkflowTriggerDetails({
  values,
  onFieldChange
}: {
  values: WorkflowFormValues
  onFieldChange: (name: keyof WorkflowFormValues, value: unknown) => void
}) {
  const needsThreshold =
    values.triggerType === 'expense_spike' || values.triggerType === 'sales_below_target'
  return (
    <>
      {values.triggerType === 'custom_schedule' && (
        <>
          <Field>
            <FieldLabel htmlFor="wf-time">Jam jalan</FieldLabel>
            <Input
              id="wf-time"
              name="scheduleTime"
              type="time"
              autoComplete="off"
              placeholder="08:00…"
              value={values.scheduleTime}
              onChange={(event) => onFieldChange('scheduleTime', event.target.value)}
            />
          </Field>
          <DayOfWeekPicker
            days={values.daysOfWeek}
            onChange={(next) => onFieldChange('daysOfWeek', next)}
          />
        </>
      )}
      {values.triggerType === 'interval' && (
        <NumberStepperField
          id="wf-interval"
          name="intervalHours"
          label="Ulangi setiap (jam)"
          min={1}
          max={168}
          placeholder="4…"
          value={values.intervalHours}
          onValueChange={(next) =>
            onFieldChange('intervalHours', Math.min(168, Math.max(1, next ?? 6)))
          }
        />
      )}
      {needsThreshold && (
        <Field>
          <FieldLabel htmlFor="wf-threshold">
            {values.triggerType === 'expense_spike'
              ? 'Batas pengeluaran pemicu'
              : 'Target omzet harian'}
          </FieldLabel>
          <RupiahInput
            id="wf-threshold"
            name="thresholdAmountIdr"
            value={values.thresholdAmountIdr ?? null}
            onValueChange={(next) => onFieldChange('thresholdAmountIdr', next ?? undefined)}
            placeholder="Contoh: 500.000…"
          />
        </Field>
      )}
    </>
  )
}

function WorkflowCustomPromptInput({
  value,
  onChange
}: {
  value: string
  onChange: (next: string) => void
}) {
  return (
    <Field>
      <FieldLabel htmlFor="wf-prompt">Instruksi kustom untuk asisten</FieldLabel>
      <Textarea
        id="wf-prompt"
        name="customPrompt"
        autoComplete="off"
        rows={3}
        maxLength={300}
        placeholder="Contoh: Cek menu kurang laku minggu ini lalu sarankan paket hemat…"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </Field>
  )
}

function WorkflowFormHeader({ editing, onCancel }: { editing: boolean; onCancel: () => void }) {
  return (
    <div className="flex shrink-0 items-center gap-2 border-b border-border px-3 py-2">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Kembali ke daftar pengingat"
        onClick={onCancel}
      >
        <ArrowLeftIcon weight="duotone" aria-hidden="true" />
      </Button>
      <h3 className="truncate font-heading text-sm font-semibold text-foreground">
        {editing ? 'Ubah pengingat' : 'Buat pengingat otomatis'}
      </h3>
    </div>
  )
}

const PROPOSAL_CAPABLE_ACTIONS = new Set(['restock_draft', 'promo_suggest'])
const NON_PROPOSAL_CHANNELS = WORKFLOW_OUTPUT_CHANNELS.filter((ch) => ch !== 'proposal')

function WorkflowActionAndOutput({
  values,
  onActionChange,
  onFieldChange
}: {
  values: WorkflowFormValues
  onActionChange: (next: WorkflowFormValues['actionType']) => void
  onFieldChange: (name: keyof WorkflowFormValues, value: unknown) => void
}) {
  return (
    <>
      <WorkflowSelectField
        label="Apa yang dilakukan asisten"
        value={values.actionType}
        options={CHAT_WORKFLOW_ACTION_VALUES}
        labels={WORKFLOW_ACTION_LABELS}
        onChange={onActionChange}
      />
      {values.actionType === 'custom_prompt' && (
        <WorkflowCustomPromptInput
          value={values.customPrompt}
          onChange={(next) => onFieldChange('customPrompt', next)}
        />
      )}
      <WorkflowSelectField
        label="Kirim hasil ke"
        value={values.outputChannel}
        options={
          PROPOSAL_CAPABLE_ACTIONS.has(values.actionType)
            ? WORKFLOW_OUTPUT_CHANNELS
            : NON_PROPOSAL_CHANNELS
        }
        labels={WORKFLOW_OUTPUT_CHANNEL_LABELS}
        onChange={(next) => onFieldChange('outputChannel', next)}
      />
    </>
  )
}

export function NewWorkflowCard({
  workspaceId,
  editing,
  pending,
  onSave,
  onCancel
}: NewWorkflowCardProps) {
  const draftKey = `chat:wf-draft:${workspaceId ?? 'default'}`
  const form = useForm({
    defaultValues: resolveInitialWorkflowValues(editing, draftKey),
    validators: {
      onSubmit: ({ value }) => {
        const res = createWorkflowFormSchema.safeParse(buildWorkflowPayload(value))
        return res.success ? undefined : res.error.issues[0]?.message
      }
    },
    onSubmit: async ({ value, formApi }) => {
      await onSave(buildWorkflowPayload(value))
      if (!editing) removeDraft(draftKey)
      formApi.reset()
      onCancel()
    }
  })

  const values = useStore(form.store, (state) => state.values)
  const formError = useStore(form.store, (state) => state.errors[0])
  useEffect(() => {
    if (!editing) writeDraftJson(draftKey, values)
  }, [editing, draftKey, values])
  const handleCancel = () => {
    if (!editing) removeDraft(draftKey)
    onCancel()
  }
  const setField = (name: keyof WorkflowFormValues, next: unknown) =>
    form.setFieldValue(name as never, next as never)

  return (
    <form
      method="POST"
      noValidate
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(event) => {
        event.preventDefault()
        event.stopPropagation()
        void form.handleSubmit()
      }}
    >
      <WorkflowFormHeader editing={Boolean(editing)} onCancel={handleCancel} />

      <ScrollArea className="min-h-0 flex-1 overflow-hidden">
        <div className="p-4">
          <FieldGroup className="gap-4">
            <form.Field name="name">
              {(field) => {
                const error = getFirstFieldError(field.state.meta.errors, true)
                return (
                  <Field data-invalid={Boolean(error)}>
                    <FieldLabel htmlFor="wf-name">Nama pengingat</FieldLabel>
                    <Input
                      id="wf-name"
                      name="name"
                      autoComplete="off"
                      placeholder="Contoh: Cek stok kopi tiap pagi…"
                      value={field.state.value}
                      onChange={(e) => field.handleChange(e.target.value)}
                      aria-invalid={Boolean(error)}
                    />
                    {error && <FieldError>{error}</FieldError>}
                  </Field>
                )
              }}
            </form.Field>
            <WorkflowSelectField
              label="Kapan dijalankan"
              value={values.triggerType}
              options={CHAT_WORKFLOW_TRIGGER_VALUES}
              labels={WORKFLOW_TRIGGER_LABELS}
              onChange={(next) => form.setFieldValue('triggerType', next)}
            />
            <WorkflowTriggerDetails values={values} onFieldChange={setField} />
            <WorkflowActionAndOutput
              values={values}
              onActionChange={(next) => {
                form.setFieldValue('actionType', next)
                if (values.outputChannel === 'proposal' && !PROPOSAL_CAPABLE_ACTIONS.has(next)) {
                  form.setFieldValue('outputChannel', 'notification')
                }
              }}
              onFieldChange={setField}
            />
            <WorkflowAdvancedSection values={values} onFieldChange={setField} />
            {typeof formError === 'string' && <FieldError>{formError}</FieldError>}
          </FieldGroup>
        </div>
      </ScrollArea>

      <div className="flex shrink-0 items-center justify-end gap-2 border-t border-border bg-[var(--surface-footer)] px-4 py-3">
        <Button type="button" variant="outline" onClick={handleCancel}>
          Batal
        </Button>
        <Button type="submit" disabled={pending} className="flex-1">
          <CheckIcon weight="duotone" data-icon="inline-start" aria-hidden="true" />
          <span>{pending ? 'Menyimpan…' : editing ? 'Simpan Perubahan' : 'Aktifkan'}</span>
        </Button>
      </div>
    </form>
  )
}
