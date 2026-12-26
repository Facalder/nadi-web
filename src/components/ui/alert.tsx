import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from 'cn'

const alertVariants = cva(
  "group/alert relative grid w-full grid-cols-[minmax(0,1fr)] overflow-hidden rounded-xl border text-left text-sm text-foreground inset-shadow-ui-surface has-[>svg]:grid-cols-[auto_minmax(0,1fr)] *:[svg]:col-start-1 *:[svg]:row-span-2 *:[svg]:row-start-1 *:[svg]:mt-4 *:[svg]:ml-4 *:[svg]:self-start *:[svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: 'border-border bg-card *:[svg]:text-primary dark:*:[svg]:text-[#6699FF]',
        info: 'border-primary/20 bg-primary/[0.045] *:data-[slot=alert-title]:text-primary *:[svg]:text-primary dark:border-primary/30 dark:bg-primary/10 dark:*:data-[slot=alert-title]:text-[#7daeff] dark:*:[svg]:text-[#7daeff]',
        success:
          'border-emerald-500/25 bg-emerald-500/[0.055] *:data-[slot=alert-title]:text-emerald-700 *:[svg]:text-emerald-600 dark:border-emerald-400/25 dark:bg-emerald-400/10 dark:*:data-[slot=alert-title]:text-emerald-300 dark:*:[svg]:text-emerald-400',
        warning:
          'border-amber-500/30 bg-amber-500/[0.06] *:data-[slot=alert-title]:text-amber-800 *:[svg]:text-amber-600 dark:border-amber-400/25 dark:bg-amber-400/10 dark:*:data-[slot=alert-title]:text-amber-300 dark:*:[svg]:text-amber-400',
        destructive:
          'border-destructive/25 bg-destructive/[0.05] inset-shadow-btn-destructive *:data-[slot=alert-title]:text-destructive *:[svg]:text-destructive dark:border-destructive/30 dark:bg-destructive/10 dark:*:data-[slot=alert-title]:text-destructive dark:*:[svg]:text-destructive'
      }
    },
    defaultVariants: {
      variant: 'default'
    }
  }
)

function Alert({
  className,
  variant,
  ...props
}: React.ComponentProps<'div'> & VariantProps<typeof alertVariants>) {
  return (
    <div
      data-slot="alert"
      data-variant={variant ?? 'default'}
      role="alert"
      className={cn(alertVariants({ variant }), className)}
      {...props}
    />
  )
}

function AlertTitle({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="alert-title"
      className={cn(
        'col-start-1 row-start-1 px-4 pt-3.5 font-heading text-sm font-semibold text-foreground group-has-[>svg]/alert:col-start-2 group-has-[>svg]/alert:pl-2.5 [&_a]:underline [&_a]:underline-offset-3 [&_a]:hover:text-foreground',
        className
      )}
      {...props}
    />
  )
}

function AlertDescription({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="alert-description"
      className={cn(
        'col-start-1 row-start-2 px-4 pt-0.5 pb-3.5 text-sm text-balance text-foreground/80 group-has-[>svg]/alert:col-start-2 group-has-[>svg]/alert:pl-2.5 md:text-pretty [&_a]:underline [&_a]:underline-offset-3 [&_a]:hover:text-foreground [&_p:not(:last-child)]:mb-3',
        className
      )}
      {...props}
    />
  )
}

function AlertAction({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="alert-action"
      className={cn(
        'col-span-full flex flex-wrap items-center justify-end gap-2 border-t border-border/60 bg-background/65 px-4 py-2.5 inset-shadow-ui-surface group-data-[variant=destructive]/alert:border-destructive/15 group-data-[variant=info]/alert:border-primary/15 group-data-[variant=success]/alert:border-emerald-500/20 group-data-[variant=warning]/alert:border-amber-500/20 dark:bg-black/15',
        className
      )}
      {...props}
    />
  )
}

export { Alert, AlertTitle, AlertDescription, AlertAction }
