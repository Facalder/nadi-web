import { useState } from 'react'
import ChartColumn from '@/components/layout/chart-column'
import { ChartFilterBar } from '@/components/layout/chart-filter-bar'
import ChartFlow from '@/components/layout/chart-flow'
import ChartLines from '@/components/layout/chart-lines'
import { ChartPanel } from '@/components/layout/chart-panel'
import { ChartRanked } from '@/components/layout/chart-ranked'
import { FLOW_SERIES, LINE_SERIES } from '@/components/layout/chart-series'
import { ChartSeriesToggle, useVisibleSeries } from '@/components/layout/chart-series-toggle'
import { formatIdr } from '@/shared/format'

const DAYS = Array.from({ length: 30 }, (_, index) => ({
  key: `2026-09-${String(index + 1).padStart(2, '0')}`,
  label: `${index + 1} Sep`,
  detail: `${index + 1} September`,
  value: index === 9 ? 0 : 450_000 + ((index * 137_000) % 900_000),
  muted: index === 29
}))

const FLOW = DAYS.slice(0, 14).map((day, index) => ({
  ...day,
  inflowIdr: day.value,
  outflowIdr: index % 4 === 0 ? 1_600_000 : 250_000
}))

const LINES = DAYS.slice(0, 14).map((day, index) => ({
  ...day,
  actual: 20 + ((index * 7) % 15),
  predicted: 22 + ((index * 5) % 11)
}))

const MENUS = [
  { id: 'a', label: 'Es Kopi Susu Gula Aren Ukuran Besar', value: 4_850_000 },
  { id: 'b', label: 'Roti Bakar Cokelat', value: 2_100_000 },
  { id: 'c', label: 'Teh Manis', value: 640_000 }
].map((menu) => ({
  ...menu,
  valueText: formatIdr(menu.value),
  detail: 'untung kotor 42%'
}))

const READY = {
  isPending: false,
  isError: false,
  isFetching: false,
  hasData: true,
  onRetry: () => {}
}

const table = (rows: Array<{ detail: string; value: number }>) => ({
  columns: ['Tanggal', 'Jumlah'],
  rows: rows.map((row) => [row.detail, formatIdr(row.value)])
})

export const BatangDanFilter = () => {
  const [preset, setPreset] = useState('30')
  const [selected, setSelected] = useState<string | null>(null)
  const days = DAYS.slice(-Number(preset))
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-3">
      <ChartFilterBar
        presets={[
          { value: '7', label: '7 hari' },
          { value: '30', label: '30 hari' }
        ]}
        activePreset={preset}
        onPreset={setPreset}
        custom={null}
        onRange={() => {}}
        maxDays={92}
        today="2026-09-30"
        chips={
          selected
            ? [{ key: 'menu', label: 'Menu terpilih', onRemove: () => setSelected(null) }]
            : []
        }
        onClearAll={() => setSelected(null)}
      />
      <ChartPanel
        title="Omzet harian"
        insight="Naik 12% dari periode sebelumnya"
        state={READY}
        table={table(days)}
        plot
      >
        <ChartColumn
          data={days}
          unit="rupiah"
          seriesLabel="Omzet"
          ariaLabel="Contoh grafik omzet harian"
          formatValue={formatIdr}
        />
      </ChartPanel>
      <ChartPanel title="Menu terlaris" state={READY} table={table([])}>
        <ChartRanked
          ariaLabel="Contoh menu terlaris"
          items={MENUS}
          selectedId={selected}
          onSelect={setSelected}
        />
      </ChartPanel>
    </div>
  )
}

export const DuaSeri = () => {
  const [flow, setFlow] = useVisibleSeries(FLOW_SERIES)
  const [lines, setLines] = useVisibleSeries(LINE_SERIES)
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-3">
      <ChartPanel
        title="Uang masuk dan keluar"
        state={READY}
        table={table(FLOW)}
        controls={
          <ChartSeriesToggle
            label="Seri grafik"
            series={FLOW_SERIES}
            visible={flow}
            onChange={setFlow}
          />
        }
        plot
      >
        <ChartFlow data={FLOW} visible={flow} ariaLabel="Contoh grafik uang masuk dan keluar" />
      </ChartPanel>
      <ChartPanel
        title="Perkiraan dan kenyataan"
        state={READY}
        table={table([])}
        controls={
          <ChartSeriesToggle
            label="Seri grafik"
            series={LINE_SERIES}
            visible={lines}
            onChange={setLines}
          />
        }
        plot
      >
        <ChartLines data={LINES} visible={lines} ariaLabel="Contoh grafik perkiraan" />
      </ChartPanel>
    </div>
  )
}

export const KeadaanKosongDanGagal = () => (
  <div className="mx-auto flex max-w-4xl flex-col gap-3">
    <ChartPanel
      title="Memuat"
      state={{ ...READY, isPending: true, hasData: false }}
      table={table([])}
    >
      <p>Isi</p>
    </ChartPanel>
    <ChartPanel
      title="Kosong"
      state={READY}
      empty={{ title: 'Belum ada penjualan', description: 'Catat transaksi di Kasir.' }}
      table={table([])}
    >
      <p>Isi</p>
    </ChartPanel>
    <ChartPanel title="Gagal" state={{ ...READY, isError: true, hasData: false }} table={table([])}>
      <p>Isi</p>
    </ChartPanel>
  </div>
)
