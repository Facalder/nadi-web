import { ArrowsClockwiseIcon, WrenchIcon } from '@phosphor-icons/react'
import { SystemStateScreen } from '@/components/layout/system-state-screen'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'

const DEMO_SUPPORT = {
  whatsapp: '081234567890',
  email: 'bantuan@nadipos.id'
}

export const HalamanTidakDitemukanPublik = () => (
  <SystemStateScreen
    layout="embedded"
    tone="neutral"
    icon="not_found"
    showBrand
    usePlainBrandLink
    title="Halaman tidak ditemukan"
    description="Alamat yang kamu buka tidak tersedia atau sudah dipindahkan."
    primaryAction={
      <Button nativeButton={false} render={<a href="#beranda" />}>
        Kembali ke Beranda
      </Button>
    }
    secondaryAction={
      <Button variant="outline" nativeButton={false} render={<a href="#masuk" />}>
        Masuk ke Akun
      </Button>
    }
  />
)

export const HalamanTidakDitemukanDasbor = () => (
  <SystemStateScreen
    layout="embedded"
    tone="neutral"
    icon="not_found"
    title="Halaman dasbor tidak ditemukan"
    description="Alamat yang kamu buka di dalam dasbor tidak tersedia atau sudah dipindahkan."
    primaryAction={
      <Button nativeButton={false} render={<a href="#dasbor" />}>
        Kembali ke Dasbor
      </Button>
    }
  />
)

export const HalamanGagalDimuat = () => (
  <SystemStateScreen
    layout="embedded"
    tone="destructive"
    icon="error"
    title="Halaman gagal dimuat"
    description="Halaman ini sedang mengalami gangguan sementara. Coba muat ulang untuk melanjutkan."
    dataSafeNote="Datamu tetap aman."
    referenceCode="ERR-2026-9A4B2C"
    supportContact={DEMO_SUPPORT}
    primaryAction={
      <Button type="button" onClick={() => undefined}>
        <ArrowsClockwiseIcon data-icon="inline-start" aria-hidden="true" />
        <span>Muat Ulang Halaman</span>
      </Button>
    }
    secondaryAction={
      <Button variant="outline" nativeButton={false} render={<a href="#dasbor" />}>
        Kembali ke Dasbor
      </Button>
    }
  />
)

export const VersiBaruAplikasi = () => (
  <SystemStateScreen
    layout="embedded"
    tone="info"
    icon="update"
    showBrand
    usePlainBrandLink
    title="Ada versi baru Nadi Web"
    description="Tampilan aplikasi sudah diperbarui. Muat ulang halaman ini agar semua tombol kembali bekerja normal."
    dataSafeNote="Datamu tetap aman."
    primaryAction={
      <Button type="button" onClick={() => undefined}>
        <ArrowsClockwiseIcon data-icon="inline-start" aria-hidden="true" />
        <span>Muat Ulang Halaman</span>
      </Button>
    }
  />
)

export const ModePemeliharaanPenuh = () => (
  <SystemStateScreen
    layout="embedded"
    tone="warning"
    icon="maintenance"
    showBrand
    usePlainBrandLink
    title="Nadi Web sedang dalam pemeliharaan"
    description="Kami sedang memperbarui layanan kasir dan laporan harian selama sekitar 15 menit."
    dataSafeNote="Data tokomu tetap aman. Biarkan halaman ini terbuka agar isianmu tidak hilang."
    metaLine="Perkiraan selesai: 28 Des 2026, 23:30 · Status diperiksa otomatis tiap 30 detik."
    supportContact={DEMO_SUPPORT}
    primaryAction={
      <Button type="button" onClick={() => undefined}>
        <ArrowsClockwiseIcon data-icon="inline-start" aria-hidden="true" />
        <span>Periksa Sekarang</span>
      </Button>
    }
  />
)

export const SpandukModeHanyaBaca = () => (
  <div className="mx-auto flex max-w-3xl flex-col gap-4">
    <Alert variant="warning" role="status">
      <WrenchIcon aria-hidden="true" />
      <AlertTitle>Mode hanya baca sedang aktif</AlertTitle>
      <AlertDescription>
        Kamu masih bisa melihat data, tetapi perubahan dan transaksi sementara belum bisa disimpan.
        Perkiraan selesai: 28 Des 2026, 23:30.
      </AlertDescription>
    </Alert>
  </div>
)

export const AksesDitolak = () => (
  <SystemStateScreen
    layout="embedded"
    tone="warning"
    icon="access_denied"
    title="Akses terbatas"
    description="Jabatan akunmu belum memiliki izin untuk membuka halaman ini. Hubungi pemilik toko jika kamu membutuhkan akses."
    primaryAction={
      <Button variant="outline" nativeButton={false} render={<a href="#dasbor" />}>
        Kembali ke Beranda
      </Button>
    }
  />
)

export const AkunDiblokir = () => (
  <SystemStateScreen
    layout="embedded"
    tone="destructive"
    icon="blocked"
    showBrand
    usePlainBrandLink
    title="Akun diblokir sementara"
    description="Akun kamu sedang tidak dapat diakses oleh pengelola platform."
    supportContact={DEMO_SUPPORT}
    primaryAction={
      <Button nativeButton={false} render={<a href="#masuk" />}>
        Kembali ke Halaman Masuk
      </Button>
    }
  />
)
