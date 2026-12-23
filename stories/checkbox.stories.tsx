import { useState } from 'react'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'

export const StatusCentang = () => {
  const [cetakOtomatis, setCetakOtomatis] = useState(true)
  const [kirimEmail, setKirimEmail] = useState(false)

  return (
    <div className="mx-auto flex max-w-sm flex-col gap-4 rounded-2xl border border-border bg-card p-4">
      <div className="flex items-center gap-3">
        <Checkbox
          id="cb-cetak"
          checked={cetakOtomatis}
          onCheckedChange={(checked) => setCetakOtomatis(Boolean(checked))}
        />
        <Label htmlFor="cb-cetak">Cetak struk otomatis setelah bayar</Label>
      </div>

      <div className="flex items-center gap-3">
        <Checkbox
          id="cb-email"
          checked={kirimEmail}
          onCheckedChange={(checked) => setKirimEmail(Boolean(checked))}
        />
        <Label htmlFor="cb-email">Kirim salinan struk ke email pelanggan</Label>
      </div>

      <div className="flex items-center gap-3">
        <Checkbox id="cb-invalid" aria-invalid="true" />
        <Label htmlFor="cb-invalid">Setujui syarat retur (wajib dicentang)</Label>
      </div>

      <div className="flex items-center gap-3">
        <Checkbox id="cb-disabled" checked disabled />
        <Label htmlFor="cb-disabled">Catat log audit kasir (terkunci)</Label>
      </div>
    </div>
  )
}
