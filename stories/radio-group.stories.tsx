import { useState } from 'react'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'

export const PilihanTunggal = () => {
  const [metode, setMetode] = useState('qris')

  return (
    <div className="mx-auto max-w-sm rounded-2xl border border-border bg-card p-4">
      <RadioGroup value={metode} onValueChange={(next) => setMetode(String(next))}>
        <div className="flex items-center gap-3">
          <RadioGroupItem id="rg-tunai" value="tunai" />
          <Label htmlFor="rg-tunai">Pembayaran Tunai</Label>
        </div>
        <div className="flex items-center gap-3">
          <RadioGroupItem id="rg-qris" value="qris" />
          <Label htmlFor="rg-qris">QRIS Instan</Label>
        </div>
        <div className="flex items-center gap-3">
          <RadioGroupItem id="rg-debit" value="debit" />
          <Label htmlFor="rg-debit">Kartu Debit / EDC</Label>
        </div>
      </RadioGroup>
    </div>
  )
}
