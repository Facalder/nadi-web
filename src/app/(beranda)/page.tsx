import Link from 'next/link'
import { buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { buildDashboardEntryHref, DASHBOARD_SUBPATHS, ROUTES } from '@/shared/routes'
import { cn } from 'cn'

const CAPABILITY_CARDS = [
  {
    href: buildDashboardEntryHref(DASHBOARD_SUBPATHS.POS),
    title: 'Kasir & Shift',
    description:
      'Catat penjualan tunai maupun non-tunai, kelola buka tutup shift, dan kirim pesanan ke dapur.'
  },
  {
    href: buildDashboardEntryHref(DASHBOARD_SUBPATHS.PRODUCTS),
    title: 'Menu & Stok',
    description: 'Pantau sisa stok, atur harga jual, kelola pemasok, belanja stok, dan promo aktif.'
  },
  {
    href: buildDashboardEntryHref(DASHBOARD_SUBPATHS.FINANCE),
    title: 'Uang & Rekap',
    description:
      'Catat pengeluaran harian, periksa selisih kas shift, dan telusuri seluruh riwayat transaksi.'
  },
  {
    href: buildDashboardEntryHref(DASHBOARD_SUBPATHS.APPROVALS),
    title: 'Kontrol Penuh Pemilik',
    description: 'Tinjau perkiraan ramai dan setiap saran operasional sebelum dijalankan ke tokomu.'
  }
] as const

export default function MarketingHomePage() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-16 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <section className="flex flex-col items-start gap-5">
        <h1 className="type-display max-w-3xl text-foreground">
          Operasional kasir, stok, dan rekap harian dalam satu tempat.
        </h1>
        <p className="type-lead prose-measure text-muted-foreground">
          Catat transaksi di kasir, pantau stok menu dan bahan, lalu periksa ringkasan uang toko
          setiap hari dari satu tempat.
        </p>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Link href={ROUTES.LOGIN} className={cn(buttonVariants({ variant: 'default' }))}>
            Masuk ke Toko
          </Link>
          <Link href={ROUTES.REGISTER} className={cn(buttonVariants({ variant: 'outline' }))}>
            Daftar Akun Baru
          </Link>
        </div>
      </section>

      <section aria-label="Ringkasan fitur operasional">
        <Card className="grid grid-cols-1 gap-0 overflow-hidden rounded-2xl p-0 sm:grid-cols-2 lg:grid-cols-4">
          {CAPABILITY_CARDS.map((item, index) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex flex-col gap-2 bg-background p-6 inset-shadow-ui-surface transition-[color,background-color,box-shadow] hover:bg-card hover:inset-shadow-btn-surface focus-visible:z-10',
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
        </Card>
      </section>
    </div>
  )
}
