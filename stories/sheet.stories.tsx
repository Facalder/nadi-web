import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger
} from '@/components/ui/sheet'

export const PanelSamping = () => {
  return (
    <div className="mx-auto max-w-sm">
      <Sheet>
        <SheetTrigger render={<Button variant="outline" size="lg" />}>
          Buka Detail Struk
        </SheetTrigger>
        <SheetContent side="right">
          <SheetHeader>
            <SheetTitle>Struk INV-20261223-084</SheetTitle>
            <SheetDescription>Cabang Bandung Selatan · Kasir Dini</SheetDescription>
          </SheetHeader>
          <div className="flex flex-col gap-3 px-6 text-sm">
            <div className="flex justify-between">
              <span>2x Es Kopi Susu</span>
              <span className="type-numeric">Rp 56.000</span>
            </div>
            <div className="flex justify-between">
              <span>1x Roti Mentega</span>
              <span className="type-numeric">Rp 24.000</span>
            </div>
          </div>
          <SheetFooter>
            <SheetClose render={<Button size="lg" />}>Tutup</SheetClose>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  )
}
