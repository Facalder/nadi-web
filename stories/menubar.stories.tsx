import {
  Menubar,
  MenubarContent,
  MenubarItem,
  MenubarMenu,
  MenubarSeparator,
  MenubarShortcut,
  MenubarTrigger
} from '@/components/ui/menubar'

export const BilahMenu = () => {
  return (
    <div className="mx-auto w-fit">
      <Menubar>
        <MenubarMenu>
          <MenubarTrigger>Kasir</MenubarTrigger>
          <MenubarContent>
            <MenubarItem>
              Transaksi Baru <MenubarShortcut>Ctrl+N</MenubarShortcut>
            </MenubarItem>
            <MenubarItem>Tahan Struk</MenubarItem>
            <MenubarSeparator />
            <MenubarItem variant="destructive">Tutup Register</MenubarItem>
          </MenubarContent>
        </MenubarMenu>
        <MenubarMenu>
          <MenubarTrigger>Laporan</MenubarTrigger>
          <MenubarContent>
            <MenubarItem>Ringkasan Shift</MenubarItem>
            <MenubarItem>Ekspor CSV</MenubarItem>
          </MenubarContent>
        </MenubarMenu>
      </Menubar>
    </div>
  )
}
