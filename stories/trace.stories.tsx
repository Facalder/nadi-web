import { CheckCircleIcon, ClockIcon, DatabaseIcon } from '@phosphor-icons/react'
import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceDescription,
  TraceIcon,
  TraceLine,
  TraceTitle
} from '@/components/ui/trace'

export const JejakProses = () => {
  return (
    <div className="mx-auto max-w-md rounded-2xl border border-border bg-card p-4">
      <Trace>
        <TraceLine>
          <TraceIcon>
            <CheckCircleIcon aria-hidden="true" />
          </TraceIcon>
          <TraceTitle>Ambil data penjualan D1</TraceTitle>
          <TraceDescription>120 ms</TraceDescription>
        </TraceLine>

        <TraceCollapsible defaultOpen>
          <TraceCollapsibleTrigger>
            <TraceLine status="running">
              <TraceIcon>
                <DatabaseIcon aria-hidden="true" />
              </TraceIcon>
              <TraceTitle>Hitung rekomendasi restock cabang</TraceTitle>
              <TraceDescription>34 SKU</TraceDescription>
            </TraceLine>
          </TraceCollapsibleTrigger>
          <TraceCollapsibleContent>
            Memeriksa sisa stok terhadap batas aman 7 hari pada cabang Bandung dan Surabaya.
          </TraceCollapsibleContent>
        </TraceCollapsible>

        <TraceLine status="pending">
          <TraceIcon>
            <ClockIcon aria-hidden="true" />
          </TraceIcon>
          <TraceTitle>Siapkan persetujuan manajer</TraceTitle>
        </TraceLine>
      </Trace>
    </div>
  )
}
