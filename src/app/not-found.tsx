import Link from 'next/link'
import { SystemStateScreen } from '@/components/layout/system-state-screen'
import { Button } from '@/components/ui/button'
import { ROUTES } from '@/shared/routes'

export default function NotFoundPage() {
  return (
    <main>
      <SystemStateScreen
        layout="page"
        tone="neutral"
        icon="not_found"
        title="Halaman tidak ditemukan"
        description="Alamat yang kamu buka tidak tersedia atau sudah dipindahkan."
        primaryAction={
          <Button nativeButton={false} render={<Link href={ROUTES.HOME} />}>
            Kembali ke Beranda
          </Button>
        }
        secondaryAction={
          <Button variant="outline" nativeButton={false} render={<Link href={ROUTES.LOGIN} />}>
            Masuk ke Akun
          </Button>
        }
      />
    </main>
  )
}
