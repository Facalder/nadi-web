import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from '@/components/ui/dialog'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'

export const ModalEditProduk = () => {
  return (
    <div className="mx-auto max-w-sm">
      <Dialog>
        <DialogTrigger render={<Button size="lg" />}>Ubah Harga Barang</DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ubah Harga Jual</DialogTitle>
            <DialogDescription>
              Pembaruan harga langsung berlaku pada transaksi kasir cabang aktif.
            </DialogDescription>
          </DialogHeader>
          <div className="px-5 pb-5">
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="dialog-price">Harga Jual (IDR)</FieldLabel>
                <Input
                  id="dialog-price"
                  name="sellPriceIdr"
                  autoComplete="off"
                  defaultValue="48000"
                  placeholder="Masukkan harga…"
                />
              </Field>
            </FieldGroup>
          </div>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>Batal</DialogClose>
            <DialogClose render={<Button />}>Simpan Perubahan</DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
