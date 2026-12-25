'use client'

import { WarningCircleIcon } from '@phosphor-icons/react'
import Link from 'next/link'
import { NadiLogo } from '@/components/layout/nadi-logo'
import { Button } from '@/components/ui/button'
import { ROUTES } from '@/shared/routes'

export default function ErrorPage({
  reset
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col items-start justify-center gap-4 px-6 py-12">
      <Link href={ROUTES.HOME} className="mb-2 inline-flex min-h-9 items-center rounded-lg">
        <NadiLogo />
      </Link>
      <div className="flex items-center gap-2 text-destructive">
        <WarningCircleIcon aria-hidden="true" />
        <h1 className="type-heading">Halaman gagal dimuat</h1>
      </div>
      <p className="type-body text-muted-foreground">
        Terjadi gangguan sementara saat menampilkan halaman ini. Data Anda tetap aman — muat ulang
        halaman untuk mencoba kembali.
      </p>
      <Button type="button" onClick={() => reset()}>
        Muat Ulang Halaman
      </Button>
    </main>
  )
}
