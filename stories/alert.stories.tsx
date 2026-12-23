import { CheckCircleIcon, InfoIcon, WarningCircleIcon, WarningIcon } from '@phosphor-icons/react'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'

export const VarianPeringatan = () => {
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-3">
      <Alert>
        <InfoIcon aria-hidden="true" />
        <AlertTitle>Informasi Sesi</AlertTitle>
        <AlertDescription>
          Sesi kasir berlangsung selama 8 jam dan seluruh riwayat transaksi tercatat otomatis.
        </AlertDescription>
      </Alert>

      <Alert variant="info">
        <InfoIcon aria-hidden="true" />
        <AlertTitle>Sinkronisasi Stok Aktif</AlertTitle>
        <AlertDescription>
          Data persediaan cabang Bandung sedang diperbarui ke server pusat hingga pukul 15.00 WIB.
        </AlertDescription>
        <AlertAction>
          <Button type="button" size="sm">
            Muat Ulang
          </Button>
        </AlertAction>
      </Alert>

      <Alert variant="success">
        <CheckCircleIcon aria-hidden="true" />
        <AlertTitle>Laporan Harian Tersimpan</AlertTitle>
        <AlertDescription>
          Rekap penjualan shift pagi cabang Jakarta Pusat telah diverifikasi.
        </AlertDescription>
      </Alert>

      <Alert variant="warning">
        <WarningIcon aria-hidden="true" />
        <AlertTitle>Stok Produk Menipis</AlertTitle>
        <AlertDescription>
          Tiga item utama di cabang Surabaya Timur berada di bawah batas minimum pemesanan ulang.
        </AlertDescription>
      </Alert>

      <Alert variant="destructive">
        <WarningCircleIcon aria-hidden="true" />
        <AlertTitle>Koneksi Mesin Struk Terputus</AlertTitle>
        <AlertDescription>
          Periksa kabel USB printer termal atau pilih ulang perangkat pencetak di pengaturan kasir.
        </AlertDescription>
        <AlertAction>
          <Button type="button" size="sm" variant="destructive">
            Coba Lagi
          </Button>
        </AlertAction>
      </Alert>
    </div>
  )
}
