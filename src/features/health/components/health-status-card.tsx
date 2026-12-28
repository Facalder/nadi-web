'use client'

import { ArrowsClockwiseIcon, CheckCircleIcon, WarningCircleIcon } from '@phosphor-icons/react'
import { TableStatusBadge, type TableStatusTone } from '@/components/layout/owner-table-cells'
import { DataEmptyState } from '@/components/layout/state-views'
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

function getStatusTone(state: ProbeState): TableStatusTone {
  if (state === 'ok') {
    return 'active'
  }
  if (state === 'unconfigured') {
    return 'muted'
  }
  return 'danger'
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
          <DataEmptyState
            title="Belum ada data kesehatan"
            description="Belum ada data kesehatan yang diterima dari server."
            className="py-8"
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Card className="gap-2 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium">Database D1</span>
                <TableStatusBadge
                  tone={getStatusTone(data.checks.d1)}
                  label={formatProbeLabel(data.checks.d1)}
                />
              </div>
              <p
                className="type-mono text-xs text-muted-foreground"
                spellCheck={false}
                translate="no"
              >
                binding: DB (SQLite)
              </p>
            </Card>

            <Card className="gap-2 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium">Cache Store</span>
                <TableStatusBadge
                  tone={getStatusTone(data.checks.cache.status)}
                  label={formatProbeLabel(data.checks.cache.status)}
                />
              </div>
              <p
                className="type-mono text-xs text-muted-foreground"
                spellCheck={false}
                translate="no"
              >
                driver: {data.checks.cache.driver}
              </p>
            </Card>

            <Card className="gap-2 p-3">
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
            </Card>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
