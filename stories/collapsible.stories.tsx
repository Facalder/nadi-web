import { CaretDownIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'

export const PanelLipat = () => {
  const [open, setOpen] = useState(true)

  return (
    <div className="mx-auto max-w-md rounded-2xl border border-border bg-card p-4">
      <Collapsible open={open} onOpenChange={setOpen}>
        <div className="flex items-center justify-between gap-2">
          <span className="type-label">Rincian Pajak dan Biaya Layanan</span>
          <CollapsibleTrigger render={<Button type="button" variant="ghost" size="icon-lg" />}>
            <CaretDownIcon
              className={open ? 'rotate-180 transition-transform' : 'transition-transform'}
              aria-hidden="true"
            />
          </CollapsibleTrigger>
        </div>
        <CollapsibleContent className="mt-3 flex flex-col gap-2 text-sm text-muted-foreground">
          <div className="flex justify-between">
            <span>Subtotal barang</span>
            <span className="type-numeric">Rp 150.000</span>
          </div>
          <div className="flex justify-between">
            <span>PPN (11%)</span>
            <span className="type-numeric">Rp 16.500</span>
          </div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  )
}
