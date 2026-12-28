'use client'

import { NumberStepperField } from '@/components/layout/number-stepper-field'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger
} from '@/components/ui/accordion'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import {
  CHAT_WORKFLOW_ACTION_VALUES,
  WORKFLOW_ACTION_LABELS,
  WORKFLOW_SEVERITY_LABELS,
  WORKFLOW_SEVERITY_VALUES,
  type ChatWorkflowActionValue
} from '@/shared/chat-schemas'
import { WorkflowSelectField, type WorkflowFormValues } from './chat-workflow-form-fields'

const NONE_SECONDARY = '__none__'

function clampNumber(raw: number | null, min: number, max: number, fallback: number): number {
  if (raw === null || !Number.isFinite(raw)) return fallback
  return Math.min(max, Math.max(min, raw))
}

function WorkflowGuardrailFields({
  values,
  onFieldChange
}: {
  values: WorkflowFormValues
  onFieldChange: (name: keyof WorkflowFormValues, value: unknown) => void
}) {
  return (
    <>
      <div className="flex flex-col gap-3">
        <NumberStepperField
          id="wf-cooldown"
          name="cooldownHours"
          label="Jeda (jam)"
          min={1}
          max={168}
          placeholder="6…"
          value={values.cooldownHours}
          onValueChange={(next) => onFieldChange('cooldownHours', clampNumber(next, 1, 168, 6))}
        />
        <NumberStepperField
          id="wf-buffer"
          name="stockBufferMultiplier"
          label="Sensitivitas stok"
          step={0.1}
          min={1}
          max={3}
          format={{ maximumFractionDigits: 1 }}
          placeholder="1,0…"
          value={values.stockBufferMultiplier}
          onValueChange={(next) =>
            onFieldChange('stockBufferMultiplier', clampNumber(next, 1, 3, 1))
          }
        />
      </div>
      {(values.actionType === 'open_shift' || values.secondaryActionType === 'open_shift') && (
        <NumberStepperField
          id="wf-opening-cash"
          name="openingCashIdr"
          label="Modal awal laci (Rp)"
          step={50000}
          min={0}
          max={1_000_000_000}
          placeholder="200.000…"
          value={values.openingCashIdr}
          onValueChange={(next) =>
            onFieldChange('openingCashIdr', clampNumber(next, 0, 1_000_000_000, 0))
          }
        />
      )}
      {values.actionType === 'promo_suggest' && (
        <div className="flex flex-col gap-3">
          <NumberStepperField
            id="wf-disc"
            name="maxDiscountPercent"
            label="Maks diskon (%)"
            min={1}
            max={50}
            placeholder="10…"
            value={values.maxDiscountPercent}
            onValueChange={(next) =>
              onFieldChange('maxDiscountPercent', clampNumber(next, 1, 50, 10))
            }
          />
          <NumberStepperField
            id="wf-days"
            name="promoDurationDays"
            label="Durasi promo (hari)"
            min={1}
            max={30}
            placeholder="7…"
            value={values.promoDurationDays}
            onValueChange={(next) =>
              onFieldChange('promoDurationDays', clampNumber(next, 1, 30, 7))
            }
          />
        </div>
      )}
      <div className="flex flex-col gap-3">
        <Field>
          <FieldLabel htmlFor="wf-quiet-start">Jam tenang mulai</FieldLabel>
          <Input
            id="wf-quiet-start"
            name="quietHoursStart"
            type="time"
            autoComplete="off"
            placeholder="22:00…"
            value={values.quietHoursStart}
            onChange={(e) => onFieldChange('quietHoursStart', e.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="wf-quiet-end">Jam tenang selesai</FieldLabel>
          <Input
            id="wf-quiet-end"
            name="quietHoursEnd"
            type="time"
            autoComplete="off"
            placeholder="06:00…"
            value={values.quietHoursEnd}
            onChange={(e) => onFieldChange('quietHoursEnd', e.target.value)}
          />
        </Field>
      </div>
      <WorkflowSelectField
        label="Prioritas notifikasi"
        value={values.notificationSeverity}
        options={WORKFLOW_SEVERITY_VALUES}
        labels={WORKFLOW_SEVERITY_LABELS}
        onChange={(next) => onFieldChange('notificationSeverity', next)}
      />
    </>
  )
}

export function WorkflowAdvancedSection({
  values,
  onFieldChange
}: {
  values: WorkflowFormValues
  onFieldChange: (name: keyof WorkflowFormValues, value: unknown) => void
}) {
  const secondaryVal = values.secondaryActionType || NONE_SECONDARY

  return (
    <Accordion>
      <AccordionItem value="advanced">
        <AccordionTrigger>Pengaturan lanjutan</AccordionTrigger>
        <AccordionContent className="pt-1 pb-3.5">
          <FieldGroup className="gap-3.5">
            <Field>
              <FieldLabel htmlFor="wf-desc">Catatan (opsional)</FieldLabel>
              <Input
                id="wf-desc"
                name="description"
                autoComplete="off"
                placeholder="Contoh: Fokus bahan kopi untuk akhir pekan…"
                value={values.description}
                onChange={(e) => onFieldChange('description', e.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel>Langkah tambahan</FieldLabel>
              <Select
                value={secondaryVal}
                onValueChange={(next) =>
                  onFieldChange(
                    'secondaryActionType',
                    next && next !== NONE_SECONDARY ? (next as ChatWorkflowActionValue) : ''
                  )
                }
              >
                <SelectTrigger aria-label="Langkah tambahan" className="w-full">
                  <SelectValue>
                    {values.secondaryActionType
                      ? WORKFLOW_ACTION_LABELS[values.secondaryActionType]
                      : 'Tidak ada'}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value={NONE_SECONDARY}>Tidak ada</SelectItem>
                    {CHAT_WORKFLOW_ACTION_VALUES.filter((a) => a !== values.actionType).map(
                      (opt) => (
                        <SelectItem key={opt} value={opt}>
                          {WORKFLOW_ACTION_LABELS[opt]}
                        </SelectItem>
                      )
                    )}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel htmlFor="wf-cat">Filter kategori (opsional)</FieldLabel>
              <Input
                id="wf-cat"
                name="categoryFilter"
                autoComplete="off"
                placeholder="Contoh: Minuman, Bahan Baku…"
                value={values.categoryFilter}
                onChange={(e) => onFieldChange('categoryFilter', e.target.value)}
              />
            </Field>
            <WorkflowGuardrailFields values={values} onFieldChange={onFieldChange} />
          </FieldGroup>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  )
}
