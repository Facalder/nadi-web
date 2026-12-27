'use client'

import * as React from 'react'
import { NumberField as NumberFieldPrimitive } from '@base-ui/react/number-field'
import { MinusIcon, PlusIcon } from '@phosphor-icons/react'
import { cn } from 'cn'

function NumberField({ className, ...props }: NumberFieldPrimitive.Root.Props) {
  return (
    <NumberFieldPrimitive.Root
      data-slot="number-field"
      className={cn('flex w-full min-w-0 flex-col gap-1.5', className)}
      {...props}
    />
  )
}

function NumberFieldGroup({
  className,
  size = 'default',
  ...props
}: NumberFieldPrimitive.Group.Props & {
  size?: 'sm' | 'default' | 'lg'
}) {
  return (
    <NumberFieldPrimitive.Group
      data-slot="number-field-group"
      data-size={size}
      className={cn(
        'group/number-field relative flex h-9 w-full min-w-0 items-center overflow-hidden rounded-lg border border-input bg-[var(--control-bg)] bg-clip-padding pr-0.5 text-foreground inset-shadow-ui-input transition-[color,border-color,box-shadow] duration-150 outline-none hover:border-foreground/20 data-[size=lg]:h-11 data-[size=sm]:h-8 has-[[data-slot=number-field-input]:focus-visible]:border-ring has-[[data-slot=number-field-input]:focus-visible]:ring-[3px] has-[[data-slot=number-field-input]:focus-visible]:ring-ring/50 has-[[data-slot=number-field-input][aria-invalid=true]]:border-destructive has-[[data-slot=number-field-input][aria-invalid=true]]:ring-[3px] has-[[data-slot=number-field-input][aria-invalid=true]]:ring-destructive/20 dark:hover:border-white/25 dark:has-[[data-slot=number-field-input][aria-invalid=true]]:border-destructive/50 dark:has-[[data-slot=number-field-input][aria-invalid=true]]:ring-destructive/40',
        className
      )}
      {...props}
    />
  )
}

function NumberFieldInput({ className, ...props }: NumberFieldPrimitive.Input.Props) {
  return (
    <NumberFieldPrimitive.Input
      data-slot="number-field-input"
      className={cn(
        'h-full w-full min-w-0 flex-1 bg-transparent pl-3 pr-1 text-base tabular-nums outline-none placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm',
        className
      )}
      {...props}
    />
  )
}

const stepperButtonClass =
  'inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-[color,background-color,box-shadow,transform] duration-150 ease-[var(--ease-spring)] select-none hover:bg-accent hover:text-accent-foreground hover:inset-shadow-btn-surface focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset focus-visible:outline-none active:scale-[0.94] active:inset-shadow-btn-surface-active active:duration-75 disabled:pointer-events-none disabled:opacity-40 data-[disabled]:pointer-events-none data-[disabled]:opacity-40 group-data-[size=lg]/number-field:size-9 group-data-[size=sm]/number-field:size-7'

function NumberFieldDecrement({
  className,
  children,
  'aria-label': ariaLabel = 'Kurangi nilai',
  ...props
}: NumberFieldPrimitive.Decrement.Props) {
  return (
    <NumberFieldPrimitive.Decrement
      data-slot="number-field-decrement"
      aria-label={ariaLabel}
      className={cn(stepperButtonClass, className)}
      {...props}
    >
      {children ?? <MinusIcon className="size-3.5 text-current" aria-hidden="true" />}
    </NumberFieldPrimitive.Decrement>
  )
}

function NumberFieldIncrement({
  className,
  children,
  'aria-label': ariaLabel = 'Tambah nilai',
  ...props
}: NumberFieldPrimitive.Increment.Props) {
  return (
    <NumberFieldPrimitive.Increment
      data-slot="number-field-increment"
      aria-label={ariaLabel}
      className={cn(stepperButtonClass, className)}
      {...props}
    >
      {children ?? <PlusIcon className="size-3.5 text-current" aria-hidden="true" />}
    </NumberFieldPrimitive.Increment>
  )
}

function NumberFieldScrubArea({ className, ...props }: NumberFieldPrimitive.ScrubArea.Props) {
  return (
    <NumberFieldPrimitive.ScrubArea
      data-slot="number-field-scrub-area"
      className={cn('cursor-ew-resize select-none', className)}
      {...props}
    />
  )
}

export {
  NumberField,
  NumberFieldGroup,
  NumberFieldInput,
  NumberFieldDecrement,
  NumberFieldIncrement,
  NumberFieldScrubArea
}
