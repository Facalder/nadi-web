import { MagnifyingGlassIcon } from '@phosphor-icons/react'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText
} from '@/components/ui/input-group'

export const GrupInput = () => {
  return (
    <div className="mx-auto flex max-w-md flex-col gap-4 rounded-2xl border border-border bg-card p-4">
      <InputGroup size="lg">
        <InputGroupAddon align="inline-start">
          <MagnifyingGlassIcon aria-hidden="true" />
        </InputGroupAddon>
        <InputGroupInput
          name="barcodeSearch"
          autoComplete="off"
          placeholder="Pindai barcode atau nama barang…"
        />
        <InputGroupAddon align="inline-end">
          <InputGroupButton variant="secondary" size="sm">
            Cari
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>

      <InputGroup>
        <InputGroupAddon align="inline-start">
          <InputGroupText>Rp</InputGroupText>
        </InputGroupAddon>
        <InputGroupInput name="amountIdr" autoComplete="off" placeholder="Nominal pembayaran…" />
        <InputGroupAddon align="inline-end">
          <InputGroupText>IDR</InputGroupText>
        </InputGroupAddon>
      </InputGroup>
    </div>
  )
}
