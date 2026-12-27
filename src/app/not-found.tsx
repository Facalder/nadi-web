import Link from 'next/link'
import { NadiLogo } from '@/components/layout/nadi-logo'
import { Button } from '@/components/ui/button'
import { ROUTES } from '@/shared/routes'

export default function NotFoundPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col items-start justify-center gap-4 px-6 py-12">
      <Link href={ROUTES.HOME} className="mb-2 inline-flex min-h-9 items-center rounded-lg">
        <NadiLogo />
      </Link>
      <h1 className="type-display">Halaman tidak ditemukan</h1>
      <p className="type-body text-muted-foreground">
        Halaman yang kamu buka tidak tersedia atau sudah dipindahkan.
      </p>
      <Button nativeButton={false} render={<Link href={ROUTES.HOME} />}>
        Kembali ke Beranda
      </Button>
    </main>
  )
}
