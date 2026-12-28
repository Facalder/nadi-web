'use client'

import type { ChangeEvent, ComponentProps, KeyboardEvent } from 'react'
import { useState } from 'react'
import { MinusIcon, PlusIcon } from '@phosphor-icons/react'
import { cn } from 'cn'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText
} from '@/components/ui/input-group'
import { caretAfterFormat, formatRupiahDigits, parseRupiahText } from '@/shared/rupiah-input'

const DEFAULT_STEP_IDR = 1000
const MAX_IDR = 999_999_999_999

export type RupiahInputProps = Omit<
  ComponentProps<typeof InputGroupInput>,
  'value' | 'onChange' | 'type' | 'size' | 'name' | 'autoComplete' | 'placeholder'
> & {
  name: string
  placeholder: string
  value: number | null
  onValueChange: (next: number | null) => void
  autoComplete?: string
  groupSize?: 'sm' | 'default' | 'lg'
  step?: number
  min?: number
  max?: number
  showStepper?: boolean
}

function clampRupiah(next: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(next)))
}

export function RupiahInput({
  name,
  placeholder,
  value,
  onValueChange,
  autoComplete = 'off',
  groupSize = 'default',
  step = DEFAULT_STEP_IDR,
  min = 0,
  max = MAX_IDR,
  showStepper = true,
  disabled,
  className,
  onKeyDown,
  ...props
}: RupiahInputProps) {
  const [cleared, setCleared] = useState(false)
  const display = cleared && !value ? '' : formatRupiahDigits(value)
  const canDecrement = !disabled && value !== null && value > min
  const canIncrement = !disabled && (value === null || value < max)

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target
    const parsed = parseRupiahText(input.value)
    const formatted = formatRupiahDigits(parsed)
    const caret = caretAfterFormat(input.value, input.selectionStart ?? 0, formatted)
    input.value = formatted
    input.setSelectionRange(caret, caret)
    setCleared(parsed === null)
    onValueChange(parsed)
  }

  function applyStep(delta: number) {
    const base = value ?? min
    const next = clampRupiah(base + delta, min, max)
    setCleared(false)
    onValueChange(next)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    onKeyDown?.(event)
    if (event.defaultPrevented || disabled || !showStepper) return
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
    event.preventDefault()
    const amount = event.shiftKey ? step * 10 : step
    applyStep(event.key === 'ArrowUp' ? amount : -amount)
  }

  return (
    <InputGroup
      size={groupSize}
      className="has-[>[data-align=inline-start]]:[&>input]:pl-1 has-[>[data-align=inline-end]]:[&>input]:pr-1"
    >
      <InputGroupAddon className="pl-2.5 pr-0">
        <InputGroupText>Rp</InputGroupText>
      </InputGroupAddon>
      <InputGroupInput
        {...props}
        type="text"
        inputMode="numeric"
        name={name}
        autoComplete={autoComplete}
        placeholder={placeholder}
        disabled={disabled}
        value={display}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        className={cn('type-numeric', className)}
      />
      {showStepper && (
        <InputGroupAddon
          align="inline-end"
          className="gap-1 border-l border-border/70 py-1 pr-1 pl-1.5 has-[>button]:pr-1"
        >
          <InputGroupButton
            type="button"
            variant="ghost"
            size="icon-sm"
            disabled={!canDecrement}
            aria-label="Kurangi nominal"
            onClick={() => applyStep(-step)}
            className="size-7 rounded-[calc(var(--radius-lg)-0.25rem)]"
          >
            <MinusIcon weight="duotone" className="size-3.5" aria-hidden="true" />
          </InputGroupButton>
          <InputGroupButton
            type="button"
            variant="ghost"
            size="icon-sm"
            disabled={!canIncrement}
            aria-label="Tambah nominal"
            onClick={() => applyStep(step)}
            className="size-7 rounded-[calc(var(--radius-lg)-0.25rem)]"
          >
            <PlusIcon weight="duotone" className="size-3.5" aria-hidden="true" />
          </InputGroupButton>
        </InputGroupAddon>
      )}
    </InputGroup>
  )
}

export function RupiahField({
  id,
  label,
  error,
  description,
  ...props
}: RupiahInputProps & {
  id: string
  label: string
  error?: string
  description?: string
}) {
  const describedBy = [error && `${id}-error`, description && `${id}-description`]
    .filter(Boolean)
    .join(' ')
  return (
    <Field data-invalid={Boolean(error)}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <RupiahInput
        {...props}
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy || undefined}
      />
      {description && <FieldDescription id={`${id}-description`}>{description}</FieldDescription>}
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </Field>
  )
}
