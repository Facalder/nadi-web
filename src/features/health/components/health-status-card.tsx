'use client'

import { ArrowsClockwiseIcon, CheckCircleIcon, WarningCircleIcon } from '@phosphor-icons/react'
import { toast } from '@/lib/toast'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from '@/components/ui/card'
import { useHealthQuery } from '../hooks/use-health-query'
import type { ProbeState } from '../types'

function formatProbeLabel(state: ProbeState): string {
  if (state === 'ok') {
    return 'Siap'
  }
  if (state === 'unconfigured') {
    return 'Belum terpasang (Fase 0.2)'
  }
  return 'Terganggu'
}

function getBadgeVariant(state: ProbeState): 'default' | 'secondary' | 'destructive' {
  if (state === 'ok') {
    return 'default'
  }
  if (state === 'unconfigured') {
    return 'secondary'
  }
  return 'destructive'
}

export function HealthStatusCard() {
  const { data, isPending, isError, refetch, isFetching } = useHealthQuery()

  return (
    <Card>
      <CardHeader>
        <CardTitle>Status Infrastruktur Layanan</CardTitle>
        <CardDescription>
          Pemeriksaan langsung endpoint /api/v1/health pada runtime Cloudflare Workers dan Hono.
        </CardDescription>
        <CardAction>
          <Button
            type="button"
            variant="outline"
            disabled={isFetching}
            onClick={() => {
              void refetch().then((result) => {
                if (!result.isError) toast.success('Data berhasil dimuat ulang.')
              })
            }}
          >
            <ArrowsClockwiseIcon data-icon="inline-start" aria-hidden="true" />
            <span>{isFetching ? 'Memeriksa…' : 'Periksa Ulang'}</span>
          </Button>
        </CardAction>
      </CardHeader>

      <CardContent>
        {isPending ? (
          <p className="text-sm text-muted-foreground">Memuat status runtime layanan…</p>
        ) : isError ? (
          <Alert variant="destructive" role="alert">
            <WarningCircleIcon aria-hidden="true" />
            <AlertTitle>Pemeriksaan kesehatan API gagal dijalankan</AlertTitle>
            <AlertDescription>
              Pastikan endpoint /api/v1/health aktif lalu coba muat ulang.
            </AlertDescription>
          </Alert>
        ) : !data ? (
          <p className="text-sm text-muted-foreground">Belum ada data kesehatan yang diterima.</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="flex flex-col gap-2 rounded-xl border border-black/4 bg-background p-3 shadow-(--shadow-float) dark:border-border dark:bg-popover dark:shadow-none">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium">Database D1</span>
                <Badge variant={getBadgeVariant(data.checks.d1)}>
                  {formatProbeLabel(data.checks.d1)}
                </Badge>
              </div>
              <p
                className="type-mono text-xs text-muted-foreground"
                spellCheck={false}
                translate="no"
              >
                binding: DB (SQLite)
              </p>
            </div>

            <div className="flex flex-col gap-2 rounded-xl border border-black/[0.04] bg-background p-3 shadow-[var(--shadow-float)] dark:border-border dark:bg-popover dark:shadow-none">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium">Cache Store</span>
                <Badge variant={getBadgeVariant(data.checks.cache.status)}>
                  {formatProbeLabel(data.checks.cache.status)}
                </Badge>
              </div>
              <p
                className="type-mono text-xs text-muted-foreground"
                spellCheck={false}
                translate="no"
              >
                driver: {data.checks.cache.driver}
              </p>
            </div>

            <div className="flex flex-col gap-2 rounded-xl border border-black/[0.04] bg-background p-3 shadow-[var(--shadow-float)] dark:border-border dark:bg-popover dark:shadow-none">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium">AI Gateway Pool</span>
                <Badge variant="secondary">
                  <CheckCircleIcon data-icon="inline-start" aria-hidden="true" />
                  <span>
                    {data.checks.llm.activeRequests}/{data.checks.llm.maxConcurrency} aktif
                  </span>
                </Badge>
              </div>
              <p
                className="type-mono text-xs text-muted-foreground"
                spellCheck={false}
                translate="no"
              >
                service: {data.service}
              </p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
