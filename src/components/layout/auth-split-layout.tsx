import Link from 'next/link'
import type { ReactNode } from 'react'
import { ThemeToggle } from '@/components/layout/theme-toggle'
import { ROUTES } from '@/shared/routes'

type AuthSplitLayoutProps = {
  children: ReactNode
}

export function AuthSplitLayout({ children }: AuthSplitLayoutProps) {
  return (
    <div className="grid min-h-dvh w-full bg-background lg:grid-cols-2">
      <div className="flex min-w-0 flex-col px-5 py-5 sm:px-10 sm:py-6">
        <header className="flex items-center justify-between gap-4">
          <Link
            href={ROUTES.HOME}
            className="font-heading text-lg font-bold tracking-normal text-foreground"
          >
            Nadi
          </Link>
          <ThemeToggle compact />
        </header>

        <main className="mx-auto mt-6 mb-auto flex w-full max-w-sm flex-col gap-6 py-4 lg:my-auto lg:py-8">
          {children}
        </main>
      </div>

      <aside aria-label="Informasi produk" className="hidden p-3 lg:flex">
        <div className="flex h-full w-full flex-col justify-between rounded-3xl bg-[#063177] p-10 text-white xl:p-12">
          <span className="type-label text-white/80">Nadi Web</span>

          <div className="flex flex-col gap-4">
            <h2 className="type-headline text-white">Operasional harian dalam satu ruang kerja.</h2>
            <p className="type-lead max-w-md text-white/85">
              Kelola katalog, pencatatan kasir, dan kesiapan stok tanpa berpindah aplikasi.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-sm text-white/75">
            <Link
              href={ROUTES.DASHBOARD}
              className="underline-offset-4 hover:text-white hover:underline"
            >
              Lihat ringkasan
            </Link>
            <Link
              href={ROUTES.ONBOARDING}
              className="underline-offset-4 hover:text-white hover:underline"
            >
              Alur penyiapan
            </Link>
          </div>
        </div>
      </aside>
    </div>
  )
}
