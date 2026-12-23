import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Panel,
  PanelActions,
  PanelContent,
  PanelDescription,
  PanelFooter,
  PanelHeader,
  PanelTitle
} from '@/components/ui/panel'

export const VarianPanel = () => {
  return (
    <div className="mx-auto grid max-w-4xl grid-cols-1 gap-4 md:grid-cols-2">
      <Panel>
        <PanelHeader>
          <div>
            <PanelTitle>Ringkasan Cabang</PanelTitle>
            <PanelDescription>Bandung Selatan · Shift pagi</PanelDescription>
          </div>
          <PanelActions>
            <Badge variant="default">Aktif</Badge>
          </PanelActions>
        </PanelHeader>
        <PanelContent className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between">
            <span className="text-muted-foreground">Penjualan</span>
            <span className="type-numeric font-medium">Rp 8.420.000</span>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-muted-foreground">Transaksi</span>
            <span className="type-mono text-xs">114 struk</span>
          </div>
        </PanelContent>
        <PanelFooter>
          <Button type="button" variant="outline" size="sm">
            Riwayat
          </Button>
          <Button type="button" size="sm">
            Tutup Shift
          </Button>
        </PanelFooter>
      </Panel>

      <Panel variant="muted" size="sm">
        <PanelHeader>
          <div>
            <PanelTitle>Panel Muted (Ringkas)</PanelTitle>
            <PanelDescription>Untuk inspektor atau rincian sekunder.</PanelDescription>
          </div>
        </PanelHeader>
        <PanelContent>
          <div className="rounded-lg border border-border bg-popover p-3 shadow-[var(--shadow-float)] dark:shadow-none">
            <p className="text-xs text-muted-foreground">
              Radius dalam (12px) selalu lebih kecil daripada panel luar (20px).
            </p>
          </div>
        </PanelContent>
      </Panel>
    </div>
  )
}
