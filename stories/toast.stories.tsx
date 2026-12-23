import { Button } from '@/components/ui/button'
import { Toaster, toast } from '@/components/ui/toast'

export const ToastBaseUI = () => {
  return (
    <Toaster>
      <div className="mx-auto flex max-w-md flex-wrap gap-3">
        <Button
          type="button"
          size="lg"
          onClick={() =>
            toast.add({
              title: 'Stok diperbarui',
              description: 'Persediaan Kopi Arabika 250g kini 48 bungkus.',
              type: 'success'
            })
          }
        >
          Tampilkan Toast Sukses
        </Button>
        <Button
          type="button"
          variant="outline"
          size="lg"
          onClick={() =>
            toast.add({
              title: 'Sinkronisasi gagal',
              description: 'Periksa koneksi internet terminal kasir.',
              type: 'error'
            })
          }
        >
          Tampilkan Toast Galat
        </Button>
      </div>
    </Toaster>
  )
}
