import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from 'cn'

const panelVariants = cva(
  'group/panel flex flex-col overflow-hidden rounded-2xl border bg-clip-padding text-sm text-foreground inset-shadow-ui-surface',
  {
    variants: {
      variant: {
        default: 'border-border bg-popover',
        muted: 'border-border bg-card',
        floating:
          'border-border bg-popover inset-shadow-ui-overlay shadow-[var(--shadow-float)] dark:shadow-none'
      },
      size: {
        default: '[--panel-padding:--spacing(4)]',
        sm: '[--panel-padding:--spacing(3)]'
      }
    },
    defaultVariants: {
      variant: 'default',
      size: 'default'
    }
  }
)

function Panel({
  className,
  variant = 'default',
  size = 'default',
  ...props
}: React.ComponentProps<'section'> & VariantProps<typeof panelVariants>) {
  return (
    <section
      data-slot="panel"
      data-variant={variant}
      data-size={size}
      className={cn(panelVariants({ variant, size }), className)}
      {...props}
    />
  )
}

function PanelHeader({ className, ...props }: React.ComponentProps<'header'>) {
  return (
    <header
      data-slot="panel-header"
      className={cn(
        'flex items-start justify-between gap-3 border-b border-border px-(--panel-padding) py-3',
        className
      )}
      {...props}
    />
  )
}

function PanelTitle({ className, ...props }: React.ComponentProps<'h3'>) {
  return (
    <h3
      data-slot="panel-title"
      className={cn('font-heading text-sm leading-snug font-semibold text-foreground', className)}
      {...props}
    />
  )
}

function PanelDescription({ className, ...props }: React.ComponentProps<'p'>) {
  return (
    <p
      data-slot="panel-description"
      className={cn('mt-0.5 text-xs leading-normal text-muted-foreground', className)}
      {...props}
    />
  )
}

function PanelActions({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="panel-actions"
      className={cn('flex shrink-0 items-center gap-1.5', className)}
      {...props}
    />
  )
}

function PanelContent({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="panel-content"
      className={cn('flex-1 p-(--panel-padding)', className)}
      {...props}
    />
  )
}

function PanelFooter({ className, ...props }: React.ComponentProps<'footer'>) {
  return (
    <footer
      data-slot="panel-footer"
      className={cn(
        'flex items-center justify-end gap-2 border-t border-border bg-[var(--surface-footer)] px-(--panel-padding) py-2.5 inset-shadow-ui-surface',
        className
      )}
      {...props}
    />
  )
}

export {
  Panel,
  PanelHeader,
  PanelTitle,
  PanelDescription,
  PanelActions,
  PanelContent,
  PanelFooter,
  panelVariants
}
