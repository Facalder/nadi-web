import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Toaster } from '@/components/ui/sonner'

export const NotifikasiSonner = () => {
  return (
    <div className="mx-auto flex max-w-md flex-wrap gap-3">
      <Toaster />
      <Button
        type="button"
        size="lg"
        onClick={() => toast.success('Transaksi INV-20261223-084 tersimpan')}
      >
        Toast Sukses
      </Button>
      <Button
        type="button"
        variant="destructive"
        size="lg"
        onClick={() => toast.error('Gagal menghubungkan ke printer struk')}
      >
        Toast Galat
      </Button>
    </div>
  )
}
