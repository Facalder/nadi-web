'use client'

import { useState } from 'react'
import { ChartBarHorizontalIcon, ChartPieSliceIcon } from '@phosphor-icons/react'
import { PiePlot } from '@/components/layout/chart-lazy'
import { ChartPanel, type ChartQueryState } from '@/components/layout/chart-panel'
import { ChartRanked } from '@/components/layout/chart-ranked'
import { chartBarClassAt, chartColorAt } from '@/components/layout/chart-series'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { formatNumberId } from '@/shared/format'
import {
  aiResponsesInsight,
  FEATURE_ADOPTION_LABELS,
  featureAdoptionInsight,
  sharePercent
} from '@/shared/monitoring-format'
import type { MonitoringTrendsDto } from '../types'

type BreakdownView = 'donut' | 'bar'

export function FeatureAdoptionPanel({
  adoption,
  state
}: {
  adoption: MonitoringTrendsDto['featureAdoption']
  state: ChartQueryState
}) {
  const hasUsage = adoption.items.some((item) => item.stores > 0)
  return (
    <ChartPanel
      title="Pemakaian fitur oleh toko aktif"
      insight={featureAdoptionInsight(adoption)}
      state={state}
      empty={
        state.hasData && !hasUsage
          ? {
              title: 'Belum ada interaksi fitur',
              description:
                'Adopsi fitur akan tampil setelah toko aktif memakai kasir atau modul lain.'
            }
          : null
      }
      table={{
        columns: ['Fitur', 'Toko memakai', 'Dari toko aktif'],
        rows: adoption.items.map((item) => [
          FEATURE_ADOPTION_LABELS[item.key],
          formatNumberId(item.stores),
          `${item.percent}%`
        ])
      }}
    >
      <ChartRanked
        ariaLabel="Pemakaian fitur oleh toko aktif"
        items={adoption.items.map((item, index) => ({
          id: item.key,
          label: FEATURE_ADOPTION_LABELS[item.key],
          value: item.stores,
          valueText: `${formatNumberId(item.stores)} toko · ${item.percent}%`,
          barClassName: chartBarClassAt(index)
        }))}
      />
    </ChartPanel>
  )
}

export function AiResponsesPanel({
  responses,
  state
}: {
  responses: MonitoringTrendsDto['aiResponses']
  state: ChartQueryState
}) {
  const [viewMode, setViewMode] = useState<BreakdownView>('donut')
  const rawItems = [
    { id: 'approved', label: 'Disetujui', value: responses.approved, colorIdx: 2 },
    { id: 'modified', label: 'Diubah dulu', value: responses.modified, colorIdx: 0 },
    { id: 'rejected', label: 'Ditolak', value: responses.rejected, colorIdx: 4 },
    { id: 'expired', label: 'Kedaluwarsa', value: responses.expired, colorIdx: 3 }
  ].filter((item) => item.value > 0)

  const items = rawItems.map((item) => ({
    id: item.id,
    label: item.label,
    value: item.value,
    valueText: `${formatNumberId(item.value)} saran · ${sharePercent(item.value, responses.total)}%`,
    color: chartColorAt(item.colorIdx),
    barClassName: chartBarClassAt(item.colorIdx)
  }))

  return (
    <ChartPanel
      title="Respons pemilik terhadap saran AI"
      insight={aiResponsesInsight(responses)}
      state={state}
      transitionKey={viewMode}
      empty={
        state.hasData && responses.total === 0
          ? {
              title: 'Belum ada keputusan saran AI',
              description: 'Respons pemilik terhadap saran asisten akan dirangkum di sini.'
            }
          : null
      }
      controls={
        <ToggleGroup
          variant="outline"
          spacing={0}
          aria-label="Bentuk grafik respons saran AI"
          value={[viewMode]}
          onValueChange={(values) => {
            const next = values[0] as BreakdownView | undefined
            if (next) setViewMode(next)
          }}
        >
          <ToggleGroupItem value="donut" aria-label="Tampilan donat">
            <ChartPieSliceIcon aria-hidden="true" weight="duotone" />
          </ToggleGroupItem>
          <ToggleGroupItem value="bar" aria-label="Tampilan peringkat">
            <ChartBarHorizontalIcon aria-hidden="true" weight="duotone" />
          </ToggleGroupItem>
        </ToggleGroup>
      }
      table={{
        columns: ['Respons', 'Jumlah', 'Proporsi'],
        rows: rawItems.map((item) => [
          item.label,
          formatNumberId(item.value),
          `${sharePercent(item.value, responses.total)}%`
        ])
      }}
    >
      {viewMode === 'donut' ? (
        <PiePlot
          ariaLabel="Proporsi respons pemilik terhadap saran asisten AI"
          items={items}
          totalLabel="Total saran"
          totalValue={formatNumberId(responses.total)}
        />
      ) : (
        <ChartRanked ariaLabel="Respons pemilik terhadap saran asisten AI" items={items} />
      )}
    </ChartPanel>
  )
}
