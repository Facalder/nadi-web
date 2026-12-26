'use client'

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

function clampNumber(raw: string, min: number, max: number, fallback: number): number {
  const num = Number(raw)
  if (!Number.isFinite(num)) return fallback
  return Math.min(max, Math.max(min, num))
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
      <div className="grid grid-cols-2 gap-3">
        <Field>
          <FieldLabel htmlFor="wf-cooldown">Jeda (jam)</FieldLabel>
          <Input
            id="wf-cooldown"
            name="cooldownHours"
            type="number"
            min={1}
            max={168}
            autoComplete="off"
            placeholder="6…"
            value={values.cooldownHours}
            onChange={(e) => onFieldChange('cooldownHours', clampNumber(e.target.value, 1, 168, 6))}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="wf-buffer">Sensitivitas stok</FieldLabel>
          <Input
            id="wf-buffer"
            name="stockBufferMultiplier"
            type="number"
            step={0.1}
            min={1}
            max={3}
            autoComplete="off"
            placeholder="1.0…"
            value={values.stockBufferMultiplier}
            onChange={(e) =>
              onFieldChange('stockBufferMultiplier', clampNumber(e.target.value, 1, 3, 1))
            }
          />
        </Field>
      </div>
      {values.actionType === 'promo_suggest' && (
        <div className="grid grid-cols-2 gap-3">
          <Field>
            <FieldLabel htmlFor="wf-disc">Maks diskon (%)</FieldLabel>
            <Input
              id="wf-disc"
              name="maxDiscountPercent"
              type="number"
              min={1}
              max={50}
              autoComplete="off"
              placeholder="10…"
              value={values.maxDiscountPercent}
              onChange={(e) =>
                onFieldChange('maxDiscountPercent', clampNumber(e.target.value, 1, 50, 10))
              }
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="wf-days">Durasi promo (hari)</FieldLabel>
            <Input
              id="wf-days"
              name="promoDurationDays"
              type="number"
              min={1}
              max={30}
              autoComplete="off"
              placeholder="7…"
              value={values.promoDurationDays}
              onChange={(e) =>
                onFieldChange('promoDurationDays', clampNumber(e.target.value, 1, 30, 7))
              }
            />
          </Field>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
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
