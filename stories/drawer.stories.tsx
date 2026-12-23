import { Button } from '@/components/ui/button'
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger
} from '@/components/ui/drawer'

export const LaciGeser = () => {
  return (
    <div className="mx-auto max-w-sm">
      <Drawer showSwipeHandle>
        <DrawerTrigger render={<Button size="lg" />}>Buka Ringkasan Shift</DrawerTrigger>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>Ringkasan Shift Kasir</DrawerTitle>
            <DrawerDescription>
              Tarik ke bawah untuk menutup panel ringkasan transaksi harian.
            </DrawerDescription>
          </DrawerHeader>
          <div className="flex flex-col gap-2 px-4 py-3 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Transaksi tunai</span>
              <span className="type-numeric font-medium">Rp 3.120.000</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Transaksi QRIS</span>
              <span className="type-numeric font-medium">Rp 5.300.000</span>
            </div>
          </div>
          <DrawerFooter>
            <DrawerClose render={<Button size="lg" />}>Tutup Panel</DrawerClose>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    </div>
  )
}
