import {
  DotsThreeVerticalIcon,
  PencilSimpleIcon,
  PrinterIcon,
  TrashIcon
} from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'

export const MenuAksi = () => {
  return (
    <div className="mx-auto max-w-sm">
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="outline" size="lg" />}>
          <DotsThreeVerticalIcon data-icon="inline-start" aria-hidden="true" />
          <span>Opsi Pesanan</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuGroup>
            <DropdownMenuLabel>Tindakan PO-2026-0412</DropdownMenuLabel>
            <DropdownMenuItem>
              <PencilSimpleIcon aria-hidden="true" />
              <span>Sunting Item</span>
              <DropdownMenuShortcut>E</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem>
              <PrinterIcon aria-hidden="true" />
              <span>Cetak Lampiran</span>
              <DropdownMenuShortcut>P</DropdownMenuShortcut>
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive">
            <TrashIcon aria-hidden="true" />
            <span>Batalkan Pesanan</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
