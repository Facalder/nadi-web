'use client'

import Link from 'next/link'
import { InfoIcon, WarningCircleIcon, WarningOctagonIcon } from '@phosphor-icons/react'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import type { AiInsightSeverity } from '@/shared/enums'
import { formatDateTimeId } from '@/shared/format'
import { cn } from 'cn'
import { useAcknowledgeInsightMutation } from '../hooks/use-approvals'

export type LatestInsightAlertItem = {
  id: string
  severity: AiInsightSeverity
  title: string
  summaryText: string
  createdAt?: string
  acknowledgedAt?: string | null
}

function resolveAlertVariant(severity: AiInsightSeverity) {
  if (severity === 'critical') return 'destructive' as const
  if (severity === 'warning') return 'warning' as const
  return 'info' as const
}

function SeverityIcon({ severity }: { severity: AiInsightSeverity }) {
  if (severity === 'critical') {
    return <WarningOctagonIcon weight="duotone" aria-hidden="true" />
  }
  if (severity === 'warning') {
    return <WarningCircleIcon weight="duotone" aria-hidden="true" />
  }
  return <InfoIcon weight="duotone" aria-hidden="true" />
}

export function LatestInsightAlert({
  insight,
  extraUnreadCount = 0,
  showApprovalsLink = false,
  showHistoryLink = true
}: {
  insight: LatestInsightAlertItem
  extraUnreadCount?: number
  showApprovalsLink?: boolean
  showHistoryLink?: boolean
}) {
  const routes = useDashboardRoutes()
  const ackMutation = useAcknowledgeInsightMutation()

  return (
    <Alert
      variant={resolveAlertVariant(insight.severity)}
      role={insight.severity === 'critical' ? 'alert' : 'status'}
    >
      <SeverityIcon severity={insight.severity} />
      <AlertTitle className="flex flex-wrap items-center gap-2">
        <span>{insight.title}</span>
        {insight.createdAt && (
          <span className="font-sans text-xs font-normal text-muted-foreground">
            {formatDateTimeId(insight.createdAt)}
          </span>
        )}
        {extraUnreadCount > 0 && (
          <Badge
            variant="secondary"
            className="type-numeric border-transparent! bg-black/[0.06]! text-current! dark:bg-white/10!"
          >
            +{extraUnreadCount} catatan lain
          </Badge>
        )}
      </AlertTitle>
      <AlertDescription>{insight.summaryText}</AlertDescription>
      <AlertAction>
        {showHistoryLink && (
          <Link href={routes.APPROVAL_HISTORY} className={cn(buttonVariants({ variant: 'ghost' }))}>
            Lihat Riwayat
          </Link>
        )}
        {showApprovalsLink && (
          <Link href={routes.APPROVALS} className={cn(buttonVariants({ variant: 'outline' }))}>
            Tinjau Saran
          </Link>
        )}
        {!insight.acknowledgedAt && (
          <Button
            type="button"
            variant="outline"
            disabled={ackMutation.isPending}
            onClick={() => ackMutation.mutate(insight.id)}
          >
            {ackMutation.isPending ? 'Menyimpan…' : 'Tandai dibaca'}
          </Button>
        )}
      </AlertAction>
    </Alert>
  )
}
