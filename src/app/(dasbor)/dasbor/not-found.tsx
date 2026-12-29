import Link from 'next/link'
import { SystemStateScreen } from '@/components/layout/system-state-screen'
import { Button } from '@/components/ui/button'
import { ROUTES } from '@/shared/routes'

export default function DashboardNotFoundPage() {
  return (
    <SystemStateScreen
      layout="embedded"
      tone="neutral"
      icon="not_found"
      title="Halaman dasbor tidak ditemukan"
      description="Alamat yang kamu buka di dalam dasbor tidak tersedia atau sudah dipindahkan."
      primaryAction={
        <Button nativeButton={false} render={<Link href={ROUTES.DASHBOARD} />}>
          Kembali ke Dasbor
        </Button>
      }
    />
  )
}
