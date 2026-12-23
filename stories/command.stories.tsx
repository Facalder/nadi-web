import { CalculatorIcon, PackageIcon, ReceiptIcon } from '@phosphor-icons/react'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut
} from '@/components/ui/command'

export const PaletPerintah = () => {
  return (
    <div className="mx-auto max-w-md overflow-hidden rounded-2xl border border-border shadow-[var(--shadow-float)] dark:shadow-[0_8px_28px_-6px_rgb(0_0_0/0.55)]">
      <Command>
        <CommandInput placeholder="Cari menu kasir atau stok…" />
        <CommandList>
          <CommandEmpty>Perintah tidak ditemukan.</CommandEmpty>
          <CommandGroup heading="Aksi Cepat Kasir">
            <CommandItem>
              <ReceiptIcon aria-hidden="true" />
              <span>Transaksi Baru</span>
              <CommandShortcut>Ctrl+N</CommandShortcut>
            </CommandItem>
            <CommandItem>
              <CalculatorIcon aria-hidden="true" />
              <span>Rekap Laci Kasir</span>
              <CommandShortcut>Ctrl+R</CommandShortcut>
            </CommandItem>
          </CommandGroup>
          <CommandSeparator />
          <CommandGroup heading="Inventaris">
            <CommandItem>
              <PackageIcon aria-hidden="true" />
              <span>Cek Stok Minimum</span>
              <CommandShortcut>Ctrl+S</CommandShortcut>
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </Command>
    </div>
  )
}
