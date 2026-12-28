'use client'

import Link from 'next/link'
import { useState, type ReactNode } from 'react'
import {
  HouseIcon,
  ListIcon,
  SignInIcon,
  StorefrontIcon,
  UserPlusIcon
} from '@phosphor-icons/react'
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
import { buildDashboardEntryHref, DASHBOARD_SUBPATHS, ROUTES } from '@/shared/routes'
import { SITE_METADATA } from '@/shared/site-metadata'
import { cn } from 'cn'

const NAV_LINKS = [
  { href: ROUTES.DASHBOARD, label: 'Ringkasan', icon: HouseIcon },
  { href: buildDashboardEntryHref(DASHBOARD_SUBPATHS.POS), label: 'Kasir', icon: StorefrontIcon }
] as const

function MarketingFooter() {
  return (
    <footer data-slot="app-footer" className="border-t border-border bg-[var(--surface-footer)]">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-6 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div className="flex flex-col gap-1">
          <NadiLogo size="sm" tone="muted" className="self-start" />
          <span>{SITE_METADATA.footerSummary}</span>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
          <Link
            href={ROUTES.PRIVACY}
            className="rounded-sm underline-offset-4 hover:text-foreground hover:underline"
          >
            Kebijakan Privasi
          </Link>
          <Link
            href={ROUTES.TERMS}
            className="rounded-sm underline-offset-4 hover:text-foreground hover:underline"
          >
            Syarat & Ketentuan
          </Link>
          <span>
            © {SITE_METADATA.copyrightYear} {SITE_METADATA.name}
          </span>
        </div>
      </div>
    </footer>
  )
}

function MarketingMobileMenu({
  open,
  onOpenChange
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Buka menu navigasi"
            className="md:hidden"
          />
        }
      >
        <ListIcon aria-hidden="true" />
      </SheetTrigger>
      <SheetContent side="right" className="p-4 data-[side=right]:w-72">
        <SheetHeader className="border-b-0 p-0 pb-4">
          <SheetTitle>Navigasi</SheetTitle>
          <SheetDescription>Akses cepat ke ringkasan toko, kasir, dan akun.</SheetDescription>
        </SheetHeader>
        <nav aria-label="Navigasi mobile" className="flex flex-col gap-1">
          {NAV_LINKS.map((item) => {
            const Icon = item.icon
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => onOpenChange(false)}
                className={cn(buttonVariants({ variant: 'ghost' }), 'justify-start gap-2')}
              >
                <Icon weight="duotone" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            )
          })}
          <Link
            href={ROUTES.LOGIN}
            onClick={() => onOpenChange(false)}
            className={cn(buttonVariants({ variant: 'outline' }), 'mt-3 justify-center gap-1.5')}
          >
            <SignInIcon weight="duotone" aria-hidden="true" />
            <span>Masuk</span>
          </Link>
          <Link
            href={ROUTES.REGISTER}
            onClick={() => onOpenChange(false)}
            className={cn(buttonVariants({ variant: 'default' }), 'mt-1 justify-center gap-1.5')}
          >
            <UserPlusIcon weight="duotone" aria-hidden="true" />
            <span>Daftar</span>
          </Link>
        </nav>
      </SheetContent>
    </Sheet>
  )
}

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
            <Link href={ROUTES.HOME} className="inline-flex min-h-9 items-center rounded-lg">
              <NadiLogo />
            </Link>
            <nav aria-label="Navigasi utama" className="hidden items-center gap-1 md:flex">
              {NAV_LINKS.map((item) => {
                const Icon = item.icon
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'gap-1.5')}
                  >
                    <Icon weight="duotone" aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                )
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle compact />
            <div className="hidden items-center gap-2 sm:flex">
              <Link
                href={ROUTES.LOGIN}
                className={cn(buttonVariants({ variant: 'outline', size: 'default' }), 'gap-1.5')}
              >
                <SignInIcon weight="duotone" aria-hidden="true" />
                <span>Masuk</span>
              </Link>
              <Link
                href={ROUTES.REGISTER}
                className={cn(buttonVariants({ variant: 'default', size: 'default' }), 'gap-1.5')}
              >
                <UserPlusIcon weight="duotone" aria-hidden="true" />
                <span>Daftar</span>
              </Link>
            </div>
            <MarketingMobileMenu open={menuOpen} onOpenChange={setMenuOpen} />
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <MarketingFooter />
    </div>
  )
}
