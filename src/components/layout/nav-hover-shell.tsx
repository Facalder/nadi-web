'use client'

import type { ReactNode } from 'react'
import { TableStatusBadge, type TableStatusTone } from '@/components/layout/owner-table-cells'
import { HoverCardContent } from '@/components/ui/hover-card'
import { cn } from 'cn'

export const NAV_DOT_CLASSES: Record<TableStatusTone, string> = {
  active: 'bg-success',
  warn: 'bg-amber-500',
  danger: 'bg-destructive',
  info: 'bg-primary',
  muted: 'bg-muted-foreground/50'
}

export type NavHoverMetric = {
  label: string
  value: string
  detail: string
  tone?: 'default' | 'danger' | 'warn'
}

export function NavHoverDot({
  tone,
  inlineClassName
}: {
  tone: TableStatusTone
  inlineClassName?: string
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'absolute top-1.5 right-1.5 size-2 shrink-0 rounded-full ring-2 ring-background',
        inlineClassName,
        NAV_DOT_CLASSES[tone]
      )}
    />
  )
}

export function NavHoverMetricGrid({ metrics }: { metrics: readonly NavHoverMetric[] }) {
  return (
    <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border">
      {metrics.map((metric) => (
        <div key={metric.label} className="flex min-w-0 flex-col gap-0.5 bg-card px-3 py-2.5">
          <span className="truncate text-xs text-muted-foreground">{metric.label}</span>
          <span
            className={cn(
              'type-numeric truncate text-sm font-semibold',
              metric.tone === 'danger'
                ? 'text-destructive'
                : metric.tone === 'warn'
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-foreground'
            )}
          >
            {metric.value}
          </span>
          <span className="truncate text-xs text-muted-foreground">{metric.detail}</span>
        </div>
      ))}
    </div>
  )
}

export function NavHoverFrame({
  title,
  subtitle,
  badge,
  footer,
  wide = false,
  children
}: {
  title: string
  subtitle: ReactNode
  badge?: { tone: TableStatusTone; label: string } | null
  footer: string
  wide?: boolean
  children: ReactNode
}) {
  return (
    <HoverCardContent
      align="end"
      sideOffset={8}
      className={cn(
        'p-0',
        wide ? 'w-[min(31rem,calc(100vw-2rem))]' : 'w-[min(22rem,calc(100vw-2rem))]'
      )}
    >
      <div className="flex flex-col gap-4 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-heading text-sm font-semibold text-foreground">{title}</p>
            <p className="truncate text-xs text-muted-foreground">{subtitle}</p>
          </div>
          {badge && <TableStatusBadge tone={badge.tone} label={badge.label} className="shrink-0" />}
        </div>
        {children}
      </div>
      <div className="rounded-b-2xl border-t border-border bg-[var(--surface-footer)] px-4 py-2 text-xs text-muted-foreground">
        {footer}
      </div>
    </HoverCardContent>
  )
}
