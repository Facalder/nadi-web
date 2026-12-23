import { CopyIcon, PencilSimpleIcon, TrashIcon } from '@phosphor-icons/react'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuTrigger
} from '@/components/ui/context-menu'

export const MenuKonteks = () => {
  return (
    <div className="mx-auto max-w-md">
      <ContextMenu>
        <ContextMenuTrigger className="flex h-36 items-center justify-center rounded-2xl border border-dashed border-border bg-card p-4 text-center text-sm text-muted-foreground">
          Klik kanan pada area kartu barang untuk membuka menu konteks
        </ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuLabel>SKU-KP-250</ContextMenuLabel>
          <ContextMenuItem>
            <PencilSimpleIcon aria-hidden="true" />
            <span>Ubah Harga</span>
            <ContextMenuShortcut>E</ContextMenuShortcut>
          </ContextMenuItem>
          <ContextMenuItem>
            <CopyIcon aria-hidden="true" />
            <span>Salin Kode SKU</span>
            <ContextMenuShortcut>Ctrl+C</ContextMenuShortcut>
          </ContextMenuItem>
          <ContextMenuSeparator />
          <ContextMenuItem variant="destructive">
            <TrashIcon aria-hidden="true" />
            <span>Arsipkan Produk</span>
          </ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>
    </div>
  )
}
