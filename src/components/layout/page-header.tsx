import Link from 'next/link'
import type { ComponentProps, ReactNode } from 'react'
import { Button, buttonVariants } from '@/components/ui/button'
import { cn } from 'cn'

export type PageHeaderButtonVariant = 'default' | 'outline' | 'destructive'

export function PageHeaderButton({
  variant = 'default',
  type = 'button',
  className,
  ...props
}: Omit<ComponentProps<typeof Button>, 'size' | 'variant'> & {
  variant?: PageHeaderButtonVariant
}) {
  return <Button type={type} variant={variant} className={className} {...props} />
}

export function PageHeaderLink({
  variant = 'default',
  className,
  ...props
}: ComponentProps<typeof Link> & {
  variant?: PageHeaderButtonVariant
}) {
  return <Link className={cn(buttonVariants({ variant }), className)} {...props} />
}

export function PageHeader({
  title,
  description,
  icon,
  actions,
  className
}: {
  title: ReactNode
  description: ReactNode
  icon?: ReactNode
  actions?: ReactNode
  className?: string
}) {
  return (
    <section
      data-slot="page-header"
      className={cn('flex flex-wrap items-end justify-between gap-4', className)}
    >
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          {icon}
          <h1 className="type-heading text-foreground">{title}</h1>
        </div>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </section>
  )
}
