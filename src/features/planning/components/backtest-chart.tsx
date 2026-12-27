'use client'

import { LinesPlot } from '@/components/layout/chart-lazy'
import { ChartPanel } from '@/components/layout/chart-panel'
import { LINE_SERIES } from '@/components/layout/chart-series'
import { ChartSeriesToggle, useVisibleSeries } from '@/components/layout/chart-series-toggle'
import { formatDayKey } from '@/shared/chart-insights'
import { formatNumberId } from '@/shared/format'
import type { ForecastBacktest } from '../types'

export function BacktestChart({
  points,
  onRetry
}: {
  points: ForecastBacktest['points']
  onRetry: () => void
}) {
  const [visible, setVisible] = useVisibleSeries(LINE_SERIES)
  const data = points.map((point) => ({
    key: point.date,
    label: formatDayKey(point.date),
    detail: formatDayKey(point.date),
    actual: point.actualUnits,
    predicted: point.predictedUnits
  }))
  const actual = data.reduce((sum, point) => sum + point.actual, 0)
  const predicted = data.reduce((sum, point) => sum + point.predicted, 0)
  const insight =
    actual > 0
      ? `Dalam ${data.length} hari terjual ${formatNumberId(actual)} porsi, perkiraannya ${formatNumberId(predicted)} porsi`
      : null
  return (
    <ChartPanel
      title="Perkiraan dan kenyataan"
      insight={insight}
      state={{ isPending: false, isError: false, isFetching: false, hasData: true, onRetry }}
      empty={
        actual === 0
          ? {
              title: 'Belum ada penjualan untuk dibandingkan',
              description: 'Grafik muncul setelah ada penjualan pada hari yang diuji.'
            }
          : null
      }
      plot
      controls={
        <ChartSeriesToggle
          label="Seri grafik"
          series={LINE_SERIES}
          visible={visible}
          onChange={setVisible}
        />
      }
      table={{
        columns: ['Tanggal', 'Kenyataan', 'Perkiraan'],
        rows: data.map((point) => [
          point.detail,
          formatNumberId(point.actual),
          formatNumberId(point.predicted)
        ])
      }}
    >
      <LinesPlot
        data={data}
        visible={visible}
        ariaLabel={`Grafik perkiraan dan kenyataan. ${insight ?? ''}`}
      />
    </ChartPanel>
  )
}
