import { Button } from '@/components/ui/button'
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger
} from '@/components/ui/popover'

export const PopoverInformasi = () => {
  return (
    <div className="mx-auto flex max-w-sm justify-center py-6">
      <Popover>
        <PopoverTrigger render={<Button variant="outline" size="lg" />}>
          Info Batas Kredit
        </PopoverTrigger>
        <PopoverContent>
          <PopoverHeader>
            <PopoverTitle>Batas Persetujuan Cabang</PopoverTitle>
            <PopoverDescription>
              Manajer cabang dapat menyetujui pembelian otomatis hingga Rp 5.000.000 per dokumen.
            </PopoverDescription>
          </PopoverHeader>
        </PopoverContent>
      </Popover>
    </div>
  )
}
