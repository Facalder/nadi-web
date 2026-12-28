'use client'

import * as React from 'react'
import { Input as InputPrimitive } from '@base-ui/react/input'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from 'cn'

import { Button } from '@/components/ui/button'

function InputGroup({
  className,
  size = 'default',
  ...props
}: React.ComponentProps<'div'> & {
  size?: 'sm' | 'default' | 'lg'
}) {
  return (
    <div
      data-slot="input-group"
      data-size={size}
      role="group"
      className={cn(
        'group/input-group relative flex h-9 w-full min-w-0 items-center overflow-hidden rounded-lg border border-input bg-[var(--control-bg)] bg-clip-padding transition-[color,border-color,box-shadow] duration-150 outline-none hover:border-zinc-400 data-[size=lg]:h-11 data-[size=sm]:h-8 dark:hover:border-zinc-600 in-data-[slot=combobox-content]:focus-within:border-inherit in-data-[slot=combobox-content]:focus-within:ring-0 has-[>[data-align=block-end]]:h-auto has-[>[data-align=block-end]]:flex-col has-[>[data-align=block-start]]:h-auto has-[>[data-align=block-start]]:flex-col has-[>textarea]:h-auto has-[[data-slot=input-group-control]:focus-visible]:[&:not(:has([popover]_[data-slot=input-group-control]:focus-visible))]:border-ring has-[[data-slot=input-group-control]:focus-visible]:[&:not(:has([popover]_[data-slot=input-group-control]:focus-visible))]:ring-2 has-[[data-slot=input-group-control]:focus-visible]:[&:not(:has([popover]_[data-slot=input-group-control]:focus-visible))]:ring-ring/30 has-[[data-slot][aria-invalid=true]]:[&:not(:has([popover]_[data-slot][aria-invalid=true]))]:border-destructive has-[[data-slot][aria-invalid=true]]:[&:not(:has([popover]_[data-slot][aria-invalid=true]))]:ring-2 has-[[data-slot][aria-invalid=true]]:[&:not(:has([popover]_[data-slot][aria-invalid=true]))]:ring-destructive/20 dark:has-[[data-slot][aria-invalid=true]]:[&:not(:has([popover]_[data-slot][aria-invalid=true]))]:ring-destructive/35 has-[>[data-align=block-end]]:[&>input]:pt-2.5 has-[>[data-align=block-start]]:[&>input]:pb-2.5 has-[>[data-align=inline-end]]:[&>input]:pr-2 has-[>[data-align=inline-start]]:[&>input]:pl-2',
        className
      )}
      {...props}
    />
  )
}

const inputGroupAddonVariants = cva(
  "flex h-auto cursor-text items-center justify-center gap-1.5 text-sm font-medium text-muted-foreground select-none group-data-[disabled=true]/input-group:opacity-50 **:data-[slot=kbd]:rounded-sm **:data-[slot=kbd]:bg-muted **:data-[slot=kbd]:px-1.5 [&>svg:not([class*='size-'])]:size-4",
  {
    variants: {
      align: {
        'inline-start':
          'order-first pl-3 has-[>button]:pl-1.5 has-[>button[data-size=icon-sm]]:pl-0.5 has-[>kbd]:pl-2 group-data-[size=lg]/input-group:has-[>button[data-size=icon-sm]]:pl-1.5',
        'inline-end':
          'order-last pr-3 has-[>button]:pr-1.5 has-[>button[data-size=icon-sm]]:pr-0.5 has-[>kbd]:pr-2 group-data-[size=lg]/input-group:has-[>button[data-size=icon-sm]]:pr-1.5',
        'block-start':
          'order-first w-full justify-start px-3 pt-2.5 [.border-b]:border-border [.border-b]:pb-2.5',
        'block-end':
          'order-last w-full justify-start px-3 pb-2.5 [.border-t]:border-border [.border-t]:pt-2.5'
      }
    },
    defaultVariants: {
      align: 'inline-start'
    }
  }
)

function InputGroupAddon({
  className,
  align = 'inline-start',
  ...props
}: React.ComponentProps<'div'> & VariantProps<typeof inputGroupAddonVariants>) {
  return (
    <div
      role="group"
      data-slot="input-group-addon"
      data-align={align}
      className={cn(inputGroupAddonVariants({ align }), className)}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest('button')) {
          return
        }
        e.currentTarget.parentElement?.querySelector('input')?.focus()
      }}
      {...props}
    />
  )
}

const inputGroupButtonVariants = cva(
  'flex items-center gap-1.5 rounded-[calc(var(--radius-lg)-0.1875rem)] text-sm shadow-none focus-visible:ring-inset',
  {
    variants: {
      size: {
        xs: "h-6 gap-1 px-2 text-xs [&>svg:not([class*='size-'])]:size-3.5",
        sm: "h-8 gap-1.5 px-3 group-data-[size=sm]/input-group:h-7 [&>svg:not([class*='size-'])]:size-4",
        'icon-xs': 'size-6 p-0 has-[>svg]:p-0',
        'icon-sm':
          'relative size-8 p-0 group-data-[size=sm]/input-group:size-7 has-[>svg]:p-0 after:absolute after:-inset-0.5'
      }
    },
    defaultVariants: {
      size: 'xs'
    }
  }
)

function InputGroupButton({
  className,
  type = 'button',
  variant = 'ghost',
  size = 'xs',
  ...props
}: Omit<React.ComponentProps<typeof Button>, 'size' | 'type'> &
  VariantProps<typeof inputGroupButtonVariants> & {
    type?: 'button' | 'submit' | 'reset'
  }) {
  return (
    <Button
      type={type}
      data-size={size}
      variant={variant}
      className={cn(inputGroupButtonVariants({ size }), className)}
      {...props}
    />
  )
}

function InputGroupText({ className, ...props }: React.ComponentProps<'span'>) {
  return (
    <span
      className={cn(
        "flex items-center gap-2 text-sm text-muted-foreground [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4",
        className
      )}
      {...props}
    />
  )
}

function InputGroupInput({ className, ...props }: Omit<React.ComponentProps<'input'>, 'size'>) {
  return (
    <InputPrimitive
      data-slot="input-group-control"
      className={cn(
        'h-full w-full min-w-0 flex-1 rounded-none border-0 bg-transparent px-3 py-1 text-base text-foreground shadow-none ring-0 outline-none file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm',
        className
      )}
      {...props}
    />
  )
}

function InputGroupTextarea({ className, ...props }: React.ComponentProps<'textarea'>) {
  return (
    <textarea
      data-slot="input-group-control"
      className={cn(
        'flex field-sizing-content min-h-16 w-full min-w-0 flex-1 resize-none rounded-none border-0 bg-transparent px-3.5 py-2 text-base text-foreground shadow-none ring-0 outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50 md:text-sm',
        className
      )}
      {...props}
    />
  )
}

export {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupText,
  InputGroupInput,
  InputGroupTextarea
}
