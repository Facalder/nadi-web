'use client'

import { NadiLogo } from '@/components/layout/nadi-logo'
import { Button } from '@/components/ui/button'
import { ROUTES } from '@/shared/routes'

export default function GlobalErrorPage({ reset }: { reset: () => void }) {
  return (
    <html lang="id">
      <body className="flex min-h-dvh items-center justify-center bg-background p-6 text-foreground">
        <main className="flex max-w-md flex-col items-start gap-4">
          <a href={ROUTES.HOME} className="mb-2 inline-flex min-h-11 items-center rounded-lg">
            <NadiLogo />
          </a>
          <h1 className="type-heading">Aplikasi mengalami gangguan tak terduga</h1>
          <p className="type-body text-muted-foreground">
            Silakan muat ulang aplikasi untuk memulihkan sesi kerja Anda.
          </p>
          <Button type="button" size="lg" onClick={() => reset()}>
            Muat Ulang
          </Button>
        </main>
      </body>
    </html>
  )
}
