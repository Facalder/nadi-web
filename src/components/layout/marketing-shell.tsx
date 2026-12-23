'use client'

import Link from 'next/link'
import { useState, type ReactNode } from 'react'
import { ListIcon } from '@phosphor-icons/react'
import { NadiLogo } from '@/components/layout/nadi-logo'
import { ThemeToggle } from '@/components/layout/theme-toggle'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger
} from '@/components/ui/sheet'
import { ROUTES } from '@/shared/routes'
import { cn } from 'cn'

const NAV_LINKS = [
  { href: ROUTES.DASHBOARD, label: 'Ringkasan' },
  { href: ROUTES.POS, label: 'Kasir' },
  { href: ROUTES.ONBOARDING, label: 'Penyiapan' }
] as const

export function MarketingShell({ children }: { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header
        data-slot="app-header"
        className="sticky top-0 z-30 h-16 border-b border-border bg-background/85 backdrop-blur-xl"
      >
        <div className="mx-auto flex h-full w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-8">
            <Link href={ROUTES.HOME} className="inline-flex min-h-11 items-center rounded-lg">
              <NadiLogo />
            </Link>
            <nav aria-label="Navigasi utama" className="hidden items-center gap-1 md:flex">
              {NAV_LINKS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }))}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle compact />
            <div className="hidden items-center gap-2 sm:flex">
              <Link
                href={ROUTES.LOGIN}
                className={cn(buttonVariants({ variant: 'outline', size: 'default' }))}
              >
                Masuk
              </Link>
              <Link
                href={ROUTES.REGISTER}
                className={cn(buttonVariants({ variant: 'default', size: 'default' }))}
              >
                Daftar
              </Link>
            </div>

            <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
              <SheetTrigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-lg"
                    aria-label="Buka menu navigasi"
                    className="md:hidden"
                  />
                }
              >
                <ListIcon aria-hidden="true" />
              </SheetTrigger>
              <SheetContent side="right" className="w-72 p-4">
                <SheetHeader className="p-0 pb-4">
                  <SheetTitle>Navigasi</SheetTitle>
                  <SheetDescription>Akses contoh layout dan halaman utama.</SheetDescription>
                </SheetHeader>
                <nav aria-label="Navigasi mobile" className="flex flex-col gap-1">
                  {NAV_LINKS.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMenuOpen(false)}
                      className={cn(
                        buttonVariants({ variant: 'ghost', size: 'lg' }),
                        'justify-start'
                      )}
                    >
                      {item.label}
                    </Link>
                  ))}
                  <Link
                    href={ROUTES.LOGIN}
                    onClick={() => setMenuOpen(false)}
                    className={cn(
                      buttonVariants({ variant: 'outline', size: 'lg' }),
                      'mt-3 justify-center'
                    )}
                  >
                    Masuk
                  </Link>
                  <Link
                    href={ROUTES.REGISTER}
                    onClick={() => setMenuOpen(false)}
                    className={cn(
                      buttonVariants({ variant: 'default', size: 'lg' }),
                      'mt-1 justify-center'
                    )}
                  >
                    Daftar
                  </Link>
                </nav>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-border bg-[var(--surface-footer)]">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-6 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <NadiLogo size="sm" tone="muted" className="self-start sm:self-auto" />
          <span>Fondasi operasional toko, katalog, dan kasir.</span>
        </div>
      </footer>
    </div>
  )
}
