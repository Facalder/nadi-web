import { CaretDownIcon, PrinterIcon, ReceiptIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { ButtonGroup, ButtonGroupSeparator, ButtonGroupText } from '@/components/ui/button-group'

export const KelompokTombol = () => {
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6">
      <ButtonGroup>
        <ButtonGroupText>Kasir 01</ButtonGroupText>
        <Button type="button" variant="outline">
          <ReceiptIcon data-icon="inline-start" aria-hidden="true" />
          <span>Buat Struk</span>
        </Button>
        <ButtonGroupSeparator />
        <Button type="button" variant="outline" size="icon" aria-label="Opsi struk lainnya">
          <CaretDownIcon aria-hidden="true" />
        </Button>
      </ButtonGroup>

      <ButtonGroup orientation="vertical">
        <Button type="button" variant="outline">
          <PrinterIcon data-icon="inline-start" aria-hidden="true" />
          <span>Cetak Ulang</span>
        </Button>
        <Button type="button" variant="outline">
          Ekspor PDF
        </Button>
      </ButtonGroup>
    </div>
  )
}
