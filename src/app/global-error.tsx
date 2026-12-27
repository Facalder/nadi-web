'use client'

import { ArrowsClockwiseIcon } from '@phosphor-icons/react'
import { NadiLogo } from '@/components/layout/nadi-logo'
import { Button } from '@/components/ui/button'
import { ROUTES } from '@/shared/routes'

export default function GlobalErrorPage({ reset }: { reset: () => void }) {
  return (
    <html lang="id">
      <head>
        <title>Gangguan Aplikasi | Nadi Web</title>
        <meta name="color-scheme" content="light dark" />
      </head>
      <body className="flex min-h-dvh items-center justify-center bg-background p-6 text-foreground">
        <main className="flex max-w-md flex-col items-start gap-4">
          <a href={ROUTES.HOME} className="mb-2 inline-flex min-h-9 items-center rounded-lg">
            <NadiLogo />
          </a>
          <h1 className="type-heading">Aplikasi mengalami gangguan</h1>
          <p className="type-body text-muted-foreground">
            Muat ulang aplikasi untuk melanjutkan pekerjaanmu.
          </p>
          <Button type="button" onClick={() => reset()}>
            <ArrowsClockwiseIcon weight="duotone" data-icon="inline-start" aria-hidden="true" />
            <span>Muat Ulang</span>
          </Button>
        </main>
      </body>
    </html>
  )
}
