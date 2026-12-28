'use client'

import { Field, FieldLabel } from '@/components/ui/field'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { readDraftJson } from '@/lib/draft-storage'
import {
  WORKFLOW_EXECUTION_MODES,
  WORKFLOW_EXECUTION_MODE_LABELS,
  WORKFLOW_OUTPUT_CHANNEL_LABELS,
  type WorkflowExecutionMode,
  WORKFLOW_DAY_LABELS,
  type ChatWorkflowActionValue,
  type ChatWorkflowTriggerValue,
  type WorkflowOutputChannel,
  type WorkflowSeverityValue
} from '@/shared/chat-schemas'
import type { ChatWorkflow, CreateWorkflowPayload } from '../types'

export type WorkflowFormValues = {
  name: string
  description: string
  triggerType: ChatWorkflowTriggerValue
  actionType: ChatWorkflowActionValue
  secondaryActionType: ChatWorkflowActionValue | ''
  scheduleTime: string
  daysOfWeek: number[]
  intervalHours: number
  categoryFilter: string
  thresholdAmountIdr: number | undefined
  stockBufferMultiplier: number
  cooldownHours: number
  quietHoursStart: string
  quietHoursEnd: string
  outputChannel: WorkflowOutputChannel
  notificationSeverity: WorkflowSeverityValue
  customPrompt: string
  maxDiscountPercent: number
  promoDurationDays: number
  openingCashIdr: number
  executionMode: WorkflowExecutionMode
}

const DAY_NUMBERS = [1, 2, 3, 4, 5, 6, 0] as const

export function WorkflowSelectField<T extends string>({
  label,
  value,
  options,
  labels,
  onChange
}: {
  label: string
  value: T
  options: readonly T[]
  labels: Record<T, string>
  onChange: (next: T) => void
}) {
  return (
    <Field>
      <FieldLabel>{label}</FieldLabel>
      <Select value={value} onValueChange={(next) => next && onChange(next as T)}>
        <SelectTrigger aria-label={label} className="w-full">
          <SelectValue>{labels[value]}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {options.map((opt) => (
              <SelectItem key={opt} value={opt}>
                {labels[opt]}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </Field>
  )
}

export function WorkflowDeliveryFields({
  values,
  channels,
  onFieldChange
}: {
  values: Pick<WorkflowFormValues, 'executionMode' | 'outputChannel'>
  channels: readonly WorkflowOutputChannel[]
  onFieldChange: <K extends 'executionMode' | 'outputChannel'>(
    name: K,
    next: WorkflowFormValues[K]
  ) => void
}) {
  return (
    <>
      <WorkflowSelectField
        label="Cara jalan"
        value={values.executionMode}
        options={WORKFLOW_EXECUTION_MODES}
        labels={WORKFLOW_EXECUTION_MODE_LABELS}
        onChange={(next) => onFieldChange('executionMode', next)}
      />
      <WorkflowSelectField
        label="Kirim hasil ke"
        value={values.outputChannel}
        options={channels}
        labels={WORKFLOW_OUTPUT_CHANNEL_LABELS}
        onChange={(next) => onFieldChange('outputChannel', next)}
      />
    </>
  )
}

export function DayOfWeekPicker({
  days,
  onChange
}: {
  days: readonly number[]
  onChange: (next: number[]) => void
}) {
  return (
    <Field>
      <FieldLabel>Hari aktif</FieldLabel>
      <ToggleGroup
        multiple
        variant="outline"
        spacing={1}
        aria-label="Hari aktif"
        value={days.map(String)}
        onValueChange={(next) => onChange(next.map(Number))}
        className="flex-wrap"
      >
        {DAY_NUMBERS.map((day) => (
          <ToggleGroupItem key={day} value={String(day)}>
            {WORKFLOW_DAY_LABELS[day]}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </Field>
  )
}

export function buildWorkflowPayload(value: WorkflowFormValues): CreateWorkflowPayload {
  return {
    name: value.name.trim(),
    description: value.description.trim(),
    triggerType: value.triggerType,
    actionType: value.actionType,
    condition: {
      ...(value.triggerType === 'custom_schedule'
        ? {
            scheduleTime: value.scheduleTime || '08:00',
            daysOfWeek: value.daysOfWeek.length > 0 ? value.daysOfWeek : [1, 2, 3, 4, 5]
          }
        : {}),
      ...(value.triggerType === 'interval' ? { intervalHours: value.intervalHours || 6 } : {}),
      ...(value.categoryFilter.trim() ? { categoryFilter: value.categoryFilter.trim() } : {}),
      ...(value.thresholdAmountIdr && value.thresholdAmountIdr > 0
        ? { thresholdAmountIdr: value.thresholdAmountIdr }
        : {}),
      ...(value.stockBufferMultiplier > 1
        ? { stockBufferMultiplier: value.stockBufferMultiplier }
        : {}),
      cooldownHours: value.cooldownHours,
      ...(value.quietHoursStart && value.quietHoursEnd
        ? { quietHoursStart: value.quietHoursStart, quietHoursEnd: value.quietHoursEnd }
        : {})
    },
    actionConfig: {
      outputChannel: value.outputChannel,
      notificationSeverity: value.notificationSeverity,
      executionMode: value.executionMode,
      ...(value.secondaryActionType ? { secondaryActionType: value.secondaryActionType } : {}),
      ...(value.actionType === 'custom_prompt' && value.customPrompt.trim()
        ? { customPrompt: value.customPrompt.trim() }
        : {}),
      ...(value.actionType === 'promo_suggest'
        ? {
            maxDiscountPercent: value.maxDiscountPercent,
            promoDurationDays: value.promoDurationDays
          }
        : {}),
      ...(value.actionType === 'open_shift' || value.secondaryActionType === 'open_shift'
        ? { openingCashIdr: value.openingCashIdr }
        : {})
    }
  }
}

export function resolveInitialWorkflowValues(
  editing: ChatWorkflow | null | undefined,
  draftKey: string
): WorkflowFormValues {
  if (editing) {
    return {
      name: editing.name,
      description: editing.description,
      triggerType: editing.triggerType,
      actionType: editing.actionType,
      secondaryActionType: editing.actionConfig.secondaryActionType ?? '',
      scheduleTime: editing.condition.scheduleTime ?? '08:00',
      daysOfWeek: editing.condition.daysOfWeek ?? [1, 2, 3, 4, 5],
      intervalHours: editing.condition.intervalHours ?? 6,
      categoryFilter: editing.condition.categoryFilter ?? '',
      thresholdAmountIdr: editing.condition.thresholdAmountIdr,
      stockBufferMultiplier: editing.condition.stockBufferMultiplier ?? 1,
      cooldownHours: editing.condition.cooldownHours ?? 6,
      quietHoursStart: editing.condition.quietHoursStart ?? '',
      quietHoursEnd: editing.condition.quietHoursEnd ?? '',
      outputChannel: editing.actionConfig.outputChannel ?? 'notification',
      notificationSeverity: editing.actionConfig.notificationSeverity ?? 'info',
      customPrompt: editing.actionConfig.customPrompt ?? '',
      maxDiscountPercent: editing.actionConfig.maxDiscountPercent ?? 10,
      promoDurationDays: editing.actionConfig.promoDurationDays ?? 7,
      openingCashIdr: editing.actionConfig.openingCashIdr ?? 0,
      executionMode: editing.actionConfig.executionMode ?? 'auto'
    }
  }
  const saved = readDraftJson<Partial<WorkflowFormValues>>(draftKey, {})
  return {
    name: typeof saved.name === 'string' ? saved.name : '',
    description: typeof saved.description === 'string' ? saved.description : '',
    triggerType: saved.triggerType ?? 'daily_morning',
    actionType: saved.actionType ?? 'stock_check',
    secondaryActionType: saved.secondaryActionType ?? '',
    scheduleTime: typeof saved.scheduleTime === 'string' ? saved.scheduleTime : '08:00',
    daysOfWeek: Array.isArray(saved.daysOfWeek) ? saved.daysOfWeek : [1, 2, 3, 4, 5],
    intervalHours: typeof saved.intervalHours === 'number' ? saved.intervalHours : 6,
    categoryFilter: typeof saved.categoryFilter === 'string' ? saved.categoryFilter : '',
    thresholdAmountIdr:
      typeof saved.thresholdAmountIdr === 'number' ? saved.thresholdAmountIdr : undefined,
    stockBufferMultiplier:
      typeof saved.stockBufferMultiplier === 'number' ? saved.stockBufferMultiplier : 1,
    cooldownHours: typeof saved.cooldownHours === 'number' ? saved.cooldownHours : 6,
    quietHoursStart: typeof saved.quietHoursStart === 'string' ? saved.quietHoursStart : '',
    quietHoursEnd: typeof saved.quietHoursEnd === 'string' ? saved.quietHoursEnd : '',
    outputChannel: saved.outputChannel ?? 'notification',
    notificationSeverity: saved.notificationSeverity ?? 'info',
    customPrompt: typeof saved.customPrompt === 'string' ? saved.customPrompt : '',
    maxDiscountPercent:
      typeof saved.maxDiscountPercent === 'number' ? saved.maxDiscountPercent : 10,
    promoDurationDays: typeof saved.promoDurationDays === 'number' ? saved.promoDurationDays : 7,
    openingCashIdr: typeof saved.openingCashIdr === 'number' ? saved.openingCashIdr : 0,
    executionMode: saved.executionMode ?? 'remind'
  }
}
