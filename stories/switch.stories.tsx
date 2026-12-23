import { useState } from 'react'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'

export const SakelarOperasional = () => {
  const [modeOffline, setModeOffline] = useState(true)
  const [autoPrint, setAutoPrint] = useState(false)

  return (
    <div className="mx-auto flex max-w-sm flex-col gap-4 rounded-2xl border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-4">
        <Label htmlFor="sw-offline">Simpan transaksi saat offline</Label>
        <Switch id="sw-offline" checked={modeOffline} onCheckedChange={setModeOffline} />
      </div>

      <div className="flex items-center justify-between gap-4">
        <Label htmlFor="sw-print">Cetak ringkas (ukuran SM)</Label>
        <Switch id="sw-print" size="sm" checked={autoPrint} onCheckedChange={setAutoPrint} />
      </div>

      <div className="flex items-center justify-between gap-4">
        <Label htmlFor="sw-locked">Log audit wajib (nonaktif)</Label>
        <Switch id="sw-locked" checked disabled />
      </div>
    </div>
  )
}
