'use client'

import Link from 'next/link'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import { DataEmptyState } from '@/components/layout/state-views'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { DASHBOARD_SUBPATHS } from '@/shared/routes'
import type { FindingSeverity, StoreFindingDto } from '@/shared/screening'
import type { useProposeFinding } from '../hooks/use-screening'

const SEVERITY: Record<FindingSeverity, { label: string; variant: 'destructive' | 'secondary' }> = {
  critical: { label: 'Mendesak', variant: 'destructive' },
  warning: { label: 'Perhatikan', variant: 'secondary' },
  info: { label: 'Saran', variant: 'secondary' }
}

export function StoreFindings({
  healthScore,
  findings,
  canPropose,
  proposal
}: {
  healthScore: number
  findings: readonly StoreFindingDto[]
  canPropose: boolean
  proposal: ReturnType<typeof useProposeFinding>
}) {
  const routes = useDashboardRoutes()
  const hrefs: Record<string, string> = {
    [DASHBOARD_SUBPATHS.PRODUCTS]: routes.PRODUCTS,
    [DASHBOARD_SUBPATHS.PURCHASE_ORDERS]: routes.PURCHASE_ORDERS,
    [DASHBOARD_SUBPATHS.FINANCE]: routes.FINANCE,
    [DASHBOARD_SUBPATHS.SHIFTS]: routes.SHIFTS
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          Kesehatan toko: <span className="type-numeric">{healthScore}</span> dari 100
        </CardTitle>
        <CardDescription>
          {findings.length === 0
            ? 'Semua indikator operasional dalam batas aman.'
            : `${findings.length} temuan, dari yang paling mendesak.`}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {findings.length === 0 ? (
          <DataEmptyState
            title="Toko dalam kondisi baik"
            description="Tidak ada masalah yang perlu ditangani sekarang."
            className="py-8"
          />
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {findings.map((finding) => (
              <li
                key={finding.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div className="flex min-w-0 flex-col gap-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <Badge variant={SEVERITY[finding.severity].variant}>
                      {SEVERITY[finding.severity].label}
                    </Badge>
                    <span className="text-sm font-medium text-foreground">{finding.title}</span>
                  </span>
                  <span className="text-[13px] text-muted-foreground">{finding.detail}</span>
                  {finding.autoRestock && (
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                      <span
                        className={
                          finding.autoRestock.status === 'ready'
                            ? 'font-medium text-foreground'
                            : undefined
                        }
                      >
                        {finding.autoRestock.summary}
                      </span>
                      {finding.autoRestock.showSettingsLink && (
                        <Link
                          href={routes.SETTINGS_ASSISTANT}
                          className="font-medium text-foreground underline underline-offset-4 hover:text-foreground/80"
                        >
                          Atur otomatis
                        </Link>
                      )}
                    </span>
                  )}
                </div>
                {finding.href && finding.actionLabel && (
                  <Link
                    href={hrefs[finding.href] ?? routes.DASHBOARD}
                    className={buttonVariants({ variant: 'outline' })}
                  >
                    {finding.actionLabel}
                  </Link>
                )}
                {!finding.href && finding.actionLabel && canPropose && (
                  <Button
                    type="button"
                    variant={finding.autoRestock?.status === 'ready' ? 'default' : 'outline'}
                    disabled={proposal.pending || proposal.sentIds.includes(finding.id)}
                    onClick={() => proposal.propose(finding.id)}
                  >
                    {proposal.executedIds.includes(finding.id)
                      ? 'Pesanan dibuat'
                      : proposal.sentIds.includes(finding.id)
                        ? 'Terkirim'
                        : finding.actionLabel}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
