import Link from 'next/link'
import { buttonVariants } from '@/components/ui/button'
import { HealthStatusCard } from '@/features/health'
import { ROUTES } from '@/shared/routes'
import { cn } from 'cn'

const LAYOUT_CARDS = [
  {
    href: ROUTES.LOGIN,
    title: 'Autentikasi',
    description:
      'Layout satu kolom terpusat untuk masuk, daftar, verifikasi email, dan atur ulang kata sandi.'
  },
  {
    href: ROUTES.ONBOARDING,
    title: 'Onboarding',
    description: 'Wizard penyiapan ruang kerja 4 langkah dengan pratinjau langsung.'
  },
  {
    href: ROUTES.DASHBOARD,
    title: 'Dashboard tidak full',
    description: 'Sidebar dan konten terpusat max-w-5xl untuk manajemen dan tabel.'
  },
  {
    href: ROUTES.POS,
    title: 'Dashboard full',
    description: 'Workspace split-pane selebar layar dengan panel yang dapat digeser.'
  }
] as const

export default function MarketingHomePage() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-16 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <section className="flex flex-col items-start gap-5">
        <h1 className="type-display max-w-3xl text-foreground">Fondasi layout untuk Nadi Web.</h1>
        <p className="type-lead prose-measure text-muted-foreground">
          Seluruh shell utama tersedia langsung di App Router: publik, autentikasi, onboarding,
          dashboard terpusat, dan workspace penuh.
        </p>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Link
            href={ROUTES.LOGIN}
            className={cn(buttonVariants({ variant: 'default', size: 'lg' }))}
          >
            Buka halaman masuk
          </Link>
          <Link
            href={ROUTES.ONBOARDING}
            className={cn(buttonVariants({ variant: 'outline', size: 'lg' }))}
          >
            Coba onboarding
          </Link>
        </div>
      </section>

      <section aria-label="Daftar shell layout">
        <div className="grid grid-cols-1 overflow-hidden rounded-2xl border border-border sm:grid-cols-2 lg:grid-cols-4">
          {LAYOUT_CARDS.map((item, index) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex flex-col gap-2 bg-background p-6 transition-colors hover:bg-card focus-visible:z-10',
                index > 0 && 'border-t border-border sm:border-t-0',
                index % 2 === 1 && 'sm:border-l',
                index >= 2 && 'sm:border-t lg:border-t-0',
                index > 0 && 'lg:border-l'
              )}
            >
              <span className="font-heading text-base font-semibold text-foreground">
                {item.title}
              </span>
              <span className="type-body-sm text-muted-foreground">{item.description}</span>
            </Link>
          ))}
        </div>
      </section>

      <section aria-label="Status infrastruktur" className="max-w-5xl">
        <HealthStatusCard />
      </section>
    </div>
  )
}
