import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { ROUTES } from '@/shared/routes'

export default function NotFoundPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col items-start justify-center gap-4 px-6 py-12">
      <h1 className="type-display">Halaman tidak ditemukan</h1>
      <p className="type-body text-muted-foreground">
        Rute yang Anda tuju tidak tersedia atau telah dipindahkan.
      </p>
      <Button size="lg" render={<Link href={ROUTES.HOME} />}>
        Kembali ke Beranda
      </Button>
    </main>
  )
}
