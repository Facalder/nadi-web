'use client'

import Link from 'next/link'
import { InfoIcon, WarningCircleIcon, WarningOctagonIcon } from '@phosphor-icons/react'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import type { AiInsightSeverity } from '@/shared/enums'
import { cn } from 'cn'
import { useAcknowledgeInsightMutation } from '../hooks/use-approvals'
import type { ScanSummaryResult } from '../types'

function resolveVariant(severity: AiInsightSeverity) {
  if (severity === 'critical') return 'destructive' as const
  if (severity === 'warning') return 'warning' as const
  return 'info' as const
}

function InsightIcon({ severity }: { severity: AiInsightSeverity }) {
  if (severity === 'critical') {
    return <WarningOctagonIcon weight="duotone" aria-hidden="true" />
  }
  if (severity === 'warning') {
    return <WarningCircleIcon weight="duotone" aria-hidden="true" />
  }
  return <InfoIcon weight="duotone" aria-hidden="true" />
}

function summarizeRun(result: ScanSummaryResult): string {
  const autoOrders = result.proposalsCreated - result.approvalsCreated
  const parts = [
    autoOrders > 0 ? `${autoOrders} belanja stok dibuat otomatis.` : '',
    result.approvalsCreated > 0
      ? `${result.approvalsCreated} saran baru menunggu keputusanmu.`
      : 'Tidak ada saran baru yang menunggu keputusan.'
  ].filter(Boolean)
  return parts.join(' ')
}

export function ScanResultDialog({
  result,
  onClose
}: {
  result: ScanSummaryResult | null
  onClose: () => void
}) {
  const routes = useDashboardRoutes()
  const ackMutation = useAcknowledgeInsightMutation()
  const insight = result?.latestInsight ?? null
  const hasApprovals = (result?.approvalsCreated ?? 0) > 0

  return (
    <Dialog
      open={Boolean(result)}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Hasil Cek Kondisi Toko</DialogTitle>
          <DialogDescription>{result ? summarizeRun(result) : ''}</DialogDescription>
        </DialogHeader>
        {insight && (
          <DialogBody>
            <Alert
              variant={resolveVariant(insight.severity)}
              role={insight.severity === 'critical' ? 'alert' : 'status'}
            >
              <InsightIcon severity={insight.severity} />
              <AlertTitle>{insight.title}</AlertTitle>
              <AlertDescription>{insight.summaryText}</AlertDescription>
            </Alert>
          </DialogBody>
        )}
        <DialogFooter>
          {insight && !hasApprovals && (
            <Button
              type="button"
              variant="outline"
              disabled={ackMutation.isPending}
              onClick={() =>
                ackMutation.mutate(insight.id, {
                  onSuccess: () => onClose()
                })
              }
            >
              {ackMutation.isPending ? 'Menyimpan…' : 'Tandai dibaca'}
            </Button>
          )}
          <Button type="button" variant={hasApprovals ? 'outline' : 'default'} onClick={onClose}>
            Tutup
          </Button>
          {hasApprovals && (
            <Link
              href={routes.APPROVALS}
              onClick={onClose}
              className={cn(buttonVariants({ variant: 'default' }))}
            >
              Buka Perlu Keputusan
            </Link>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
