'use client'

import { useState } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { CashflowSummaryPeriod } from '@/shared/enums'
import { formatIdr } from '@/shared/format'
import { useCashflowSummaryQuery } from '../hooks/use-finance'

const PERIOD_OPTIONS: ReadonlyArray<{ value: CashflowSummaryPeriod; label: string }> = [
  { value: 'today', label: 'Hari Ini' },
  { value: '7d', label: '7 Hari' },
  { value: '30d', label: '30 Hari' },
  { value: 'all', label: 'Semua' }
]

function SummaryCard({
  label,
  value,
  hint,
  tone = 'default',
  loading
}: {
  label: string
  value: string
  hint: string
  tone?: 'default' | 'positive' | 'negative'
  loading: boolean
}) {
  const valueTone =
    tone === 'positive'
      ? 'text-emerald-600 dark:text-emerald-400'
      : tone === 'negative'
        ? 'text-destructive'
        : 'text-foreground'
  return (
    <Card className="py-4">
      <CardContent className="flex flex-col gap-1 px-4">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        {loading ? (
          <Skeleton className="h-7 w-32 rounded-md" />
        ) : (
          <span className={`type-numeric text-xl font-semibold tracking-tight ${valueTone}`}>
            {value}
          </span>
        )}
        <span className="text-xs text-muted-foreground">{hint}</span>
      </CardContent>
    </Card>
  )
}

export function CashflowSummaryStrip() {
  const [period, setPeriod] = useState<CashflowSummaryPeriod>('30d')
  const query = useCashflowSummaryQuery(period)
  const data = query.data
  const loading = query.isPending

  const net = data?.netCashflowIdr ?? 0
  const netLabel = `${net > 0 ? '+' : net < 0 ? '-' : ''}${formatIdr(Math.abs(net))}`

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-medium text-muted-foreground">
          Ringkasan arus kas (Penjualan Kasir + Pemasukan Lain − Pengeluaran)
        </span>
        <ToggleGroup
          variant="outline"
          spacing={0}
          value={[period]}
          onValueChange={(values) => {
            const next = values[0] as CashflowSummaryPeriod | undefined
            if (next) setPeriod(next)
          }}
        >
          {PERIOD_OPTIONS.map((opt) => (
            <ToggleGroupItem key={opt.value} value={opt.value}>
              {opt.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard
          label="Penjualan Kasir"
          value={formatIdr(data?.posSalesTotalIdr ?? 0)}
          hint={
            data
              ? `Tunai ${formatIdr(data.posSalesCashIdr)} · Non-tunai ${formatIdr(data.posSalesNonCashIdr)}`
              : 'Otomatis dari transaksi kasir'
          }
          loading={loading}
        />
        <SummaryCard
          label="Pemasukan Lain"
          value={formatIdr(data?.otherIncomeIdr ?? 0)}
          hint="Di luar transaksi penjualan kasir"
          loading={loading}
        />
        <SummaryCard
          label="Total Pengeluaran"
          value={formatIdr(data?.expenseIdr ?? 0)}
          hint={
            data && data.poExpenseIdr > 0
              ? `Termasuk belanja stok ${formatIdr(data.poExpenseIdr)}`
              : 'Belanja stok, operasional, dan gaji'
          }
          loading={loading}
        />
        <SummaryCard
          label="Arus Kas Bersih"
          value={netLabel}
          hint={
            data
              ? `Masuk ${formatIdr(data.totalInflowIdr)} − Keluar ${formatIdr(data.totalOutflowIdr)}`
              : 'Selisih seluruh uang masuk dan keluar'
          }
          tone={net > 0 ? 'positive' : net < 0 ? 'negative' : 'default'}
          loading={loading}
        />
      </div>
    </div>
  )
}
