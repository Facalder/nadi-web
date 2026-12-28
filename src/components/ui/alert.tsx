import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from 'cn'

const alertVariants = cva(
  "group/alert relative grid w-full grid-cols-[minmax(0,1fr)] overflow-hidden rounded-xl border text-left text-sm text-foreground has-[>svg]:grid-cols-[auto_minmax(0,1fr)] *:[svg]:col-start-1 *:[svg]:row-span-2 *:[svg]:row-start-1 *:[svg]:mt-4 *:[svg]:ml-4 *:[svg]:self-start *:[svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          'border-border bg-card text-foreground *:[svg]:text-primary dark:*:[svg]:text-[#5c8aff]',
        info: 'border-[#b7cbff] bg-[#eef3ff] text-[#0b2a82] *:[svg]:text-[#0043fe] *:data-[slot=alert-description]:text-[#1e3a8a] *:data-[slot=alert-title]:text-[#0b2a82] dark:border-[#1e3a8a] dark:bg-[#0d1f4d] dark:text-[#dbeafe] dark:*:[svg]:text-[#93b4ff] dark:*:data-[slot=alert-description]:text-[#bfdbfe] dark:*:data-[slot=alert-title]:text-[#eff6ff]',
        success:
          'border-[#a7dcc5] bg-[#ecf8f3] text-[#064d36] *:[svg]:text-[#00875a] *:data-[slot=alert-description]:text-[#0f5b43] *:data-[slot=alert-title]:text-[#064d36] dark:border-[#0f5b43] dark:bg-[#052e22] dark:text-[#d1fae5] dark:*:[svg]:text-[#34d399] dark:*:data-[slot=alert-description]:text-[#a7f3d0] dark:*:data-[slot=alert-title]:text-[#ecfdf5]',
        warning:
          'border-[#f0cb83] bg-[#fff6e5] text-[#6b4100] *:[svg]:text-[#b45309] *:data-[slot=alert-description]:text-[#784905] *:data-[slot=alert-title]:text-[#6b4100] dark:border-[#784d06] dark:bg-[#332200] dark:text-[#fef3c7] dark:*:[svg]:text-[#fbbf24] dark:*:data-[slot=alert-description]:text-[#fde68a] dark:*:data-[slot=alert-title]:text-[#fffbeb]',
        destructive:
          'border-[#f3bac1] bg-[#fef1f2] text-[#7f101d] *:[svg]:text-[#e11d2e] *:data-[slot=alert-description]:text-[#9f1239] *:data-[slot=alert-title]:text-[#7f101d] dark:border-[#7f1d2d] dark:bg-[#3b0a12] dark:text-[#ffe4e6] dark:*:[svg]:text-[#fb7185] dark:*:data-[slot=alert-description]:text-[#fecdd3] dark:*:data-[slot=alert-title]:text-[#fff1f2]'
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
        'col-start-1 row-start-1 px-4 pt-3.5 font-heading text-sm font-semibold text-foreground [--foreground:currentColor] [--muted-foreground:color-mix(in_oklab,currentColor_72%,transparent)] group-has-[>svg]/alert:col-start-2 group-has-[>svg]/alert:pl-2.5 [&_a]:underline [&_a]:underline-offset-3',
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
        'col-start-1 row-start-2 px-4 pt-0.5 pb-3.5 text-sm text-balance text-foreground/80 [--foreground:currentColor] [--muted-foreground:color-mix(in_oklab,currentColor_72%,transparent)] group-has-[>svg]/alert:col-start-2 group-has-[>svg]/alert:pl-2.5 md:text-pretty [&_a]:underline [&_a]:underline-offset-3 [&_p:not(:last-child)]:mb-3',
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
        'col-span-full flex flex-wrap items-center justify-end gap-2 border-t border-border bg-[var(--surface-footer)] px-4 py-2.5 group-data-[variant=destructive]/alert:border-[#f3bac1]/80 group-data-[variant=destructive]/alert:bg-[#fce2e5] group-data-[variant=info]/alert:border-[#b7cbff]/80 group-data-[variant=info]/alert:bg-[#e1ebff] group-data-[variant=success]/alert:border-[#a7dcc5]/80 group-data-[variant=success]/alert:bg-[#dbf3e9] group-data-[variant=warning]/alert:border-[#f0cb83]/80 group-data-[variant=warning]/alert:bg-[#ffecd0] dark:group-data-[variant=destructive]/alert:border-[#7f1d2d] dark:group-data-[variant=destructive]/alert:bg-[#2d070e] dark:group-data-[variant=info]/alert:border-[#1e3a8a] dark:group-data-[variant=info]/alert:bg-[#091638] dark:group-data-[variant=success]/alert:border-[#0f5b43] dark:group-data-[variant=success]/alert:bg-[#04241b] dark:group-data-[variant=warning]/alert:border-[#784d06] dark:group-data-[variant=warning]/alert:bg-[#271900]',
        className
      )}
      {...props}
    />
  )
}

export { Alert, AlertTitle, AlertDescription, AlertAction }
