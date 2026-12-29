'use client'

import { useState } from 'react'
import { ChartPanel, type ChartQueryState } from '@/components/layout/chart-panel'
import { ChartRanked } from '@/components/layout/chart-ranked'
import { chartBarClassAt } from '@/components/layout/chart-series'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { formatNumberId } from '@/shared/format'
import { journeyInsight, journeySteps } from '@/shared/monitoring-format'
import { TREND_DAYS } from '@/shared/monitoring-schemas'
import { cn } from 'cn'
import { useMonitoringTrendsQuery } from '../hooks/use-monitoring'
import type { MonitoringTrendsDto, TrendDays } from '../types'
import { AiResponsesPanel, FeatureAdoptionPanel } from './admin-interaction-panels'
import { AdminTrendPanel } from './admin-trend-panel'

type TrendScope = 'all' | 'stores' | 'ai' | 'adoption' | 'errors'

const EMPTY_JOURNEY = { registered: 0, withMenu: 0, withSale: 0, sellingLast7Days: 0 }
const EMPTY_ADOPTION: MonitoringTrendsDto['featureAdoption'] = { activeStores: 0, items: [] }
const EMPTY_RESPONSES: MonitoringTrendsDto['aiResponses'] = {
  total: 0,
  approved: 0,
  modified: 0,
  rejected: 0,
  expired: 0
}

const SCOPE_OPTIONS: ReadonlyArray<{ value: TrendScope; label: string; color?: string }> = [
  { value: 'all', label: 'Semua' },
  { value: 'stores', label: 'Toko', color: 'var(--chart-1)' },
  { value: 'ai', label: 'Asisten AI', color: 'var(--chart-6)' },
  { value: 'adoption', label: 'Adopsi Fitur', color: 'var(--chart-3)' },
  { value: 'errors', label: 'Kegagalan', color: 'var(--destructive)' }
]

function StoreJourneyPanel({
  journey,
  state
}: {
  journey: MonitoringTrendsDto['journey']
  state: ChartQueryState
}) {
  const steps = journeySteps(journey)
  return (
    <ChartPanel
      title="Perjalanan toko"
      insight={journeyInsight(journey)}
      state={state}
      empty={
        state.hasData && journey.registered === 0
          ? {
              title: 'Belum ada toko terdaftar',
              description: 'Tahap toko akan terlihat setelah ada pendaftaran.'
            }
          : null
      }
      table={{
        columns: ['Tahap', 'Toko', 'Dari terdaftar'],
        rows: steps.map((step) => [step.label, formatNumberId(step.value), `${step.percent}%`])
      }}
    >
      <ChartRanked
        ariaLabel="Jumlah toko di setiap tahap"
        items={steps.map((step, index) => ({
          id: step.id,
          label: step.label,
          value: step.value,
          valueText: `${formatNumberId(step.value)} toko · ${step.percent}%`,
          barClassName: chartBarClassAt(index)
        }))}
      />
    </ChartPanel>
  )
}

export function AdminTrendsSection() {
  const [days, setDays] = useState<TrendDays>(30)
  const [scope, setScope] = useState<TrendScope>('all')
  const query = useMonitoringTrendsQuery(days)
  const series = query.data?.series ?? []
  const state: ChartQueryState = {
    isPending: query.isPending,
    isError: query.isError,
    isFetching: query.isFetching && query.isPlaceholderData,
    hasData: Boolean(query.data),
    onRetry: () => void query.refetch()
  }
  const showStores = scope === 'all' || scope === 'stores'
  const showAi = scope === 'all' || scope === 'ai'
  const showAdoption = scope === 'all' || scope === 'adoption'
  const showErrors = scope === 'all' || scope === 'errors'
  const singleColumn = scope === 'ai' || scope === 'errors'

  return (
    <section aria-labelledby="admin-trends-title" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="admin-trends-title" className="type-title text-foreground">
          Perkembangan
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <ToggleGroup
            variant="outline"
            spacing={0}
            aria-label="Fokus grafik"
            value={[scope]}
            onValueChange={(values) => {
              const next = values[0] as TrendScope | undefined
              if (next) setScope(next)
            }}
          >
            {SCOPE_OPTIONS.map((option) => (
              <ToggleGroupItem key={option.value} value={option.value} className="gap-1.5">
                {option.color && (
                  <span
                    aria-hidden="true"
                    className="size-2 shrink-0 rounded-[2px]"
                    style={{ background: option.color }}
                  />
                )}
                <span>{option.label}</span>
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <ToggleGroup
            variant="outline"
            spacing={0}
            aria-label="Rentang waktu"
            value={[String(days)]}
            onValueChange={(values) => {
              const next = TREND_DAYS.find((option) => String(option) === values[0])
              if (next) setDays(next)
            }}
          >
            {TREND_DAYS.map((option) => (
              <ToggleGroupItem key={option} value={String(option)}>
                {option} hari
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
      </div>
      <div
        className={cn('grid min-w-0 grid-cols-1 gap-5', !singleColumn && '@4xl/main:grid-cols-2')}
      >
        {showStores && (
          <>
            <AdminTrendPanel
              title="Toko"
              metrics={['storesSelling', 'newStores']}
              series={series}
              state={state}
              colorful={scope === 'all'}
            />
            <StoreJourneyPanel journey={query.data?.journey ?? EMPTY_JOURNEY} state={state} />
          </>
        )}
        {showAi && (
          <AdminTrendPanel
            title="Asisten AI"
            metrics={['aiCompleted', 'aiFailed', 'tokens']}
            series={series}
            state={state}
            colorful={scope === 'all'}
          />
        )}
        {showAdoption && (
          <>
            <FeatureAdoptionPanel
              adoption={query.data?.featureAdoption ?? EMPTY_ADOPTION}
              state={state}
            />
            <AiResponsesPanel
              responses={query.data?.aiResponses ?? EMPTY_RESPONSES}
              state={state}
            />
          </>
        )}
        {showErrors && (
          <AdminTrendPanel
            title="Kegagalan sistem"
            metrics={['errors']}
            series={series}
            state={state}
          />
        )}
      </div>
    </section>
  )
}
