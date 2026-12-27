import Link from 'next/link'
import type { ReactNode } from 'react'
import { NadiLogo } from '@/components/layout/nadi-logo'
import { ROUTES } from '@/shared/routes'
import { SITE_METADATA } from '@/shared/site-metadata'

type AuthShellProps = {
  children: ReactNode
}

export function AuthShell({ children }: AuthShellProps) {
  return (
    <div className="flex min-h-dvh w-full flex-col bg-background">
      <header
        data-slot="app-header"
        className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-border bg-background/85 px-5 inset-shadow-ui-surface backdrop-blur-xl sm:px-8"
      >
        <Link
          href={ROUTES.HOME}
          className="inline-flex min-h-9 items-center rounded-lg transition-transform duration-150 active:duration-75 active:scale-[0.97]"
        >
          <NadiLogo />
        </Link>

        <Link
          href={ROUTES.HOME}
          aria-label="Kembali ke beranda"
          className="inline-flex size-10 items-center justify-center rounded-lg text-foreground transition-[color,background-color,box-shadow,transform,opacity] duration-150 hover:bg-accent hover:inset-shadow-btn-surface active:duration-75 active:scale-[0.95] active:inset-shadow-btn-surface-active active:opacity-75"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
            focusable="false"
            className="block size-5"
          >
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </Link>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center px-5 py-8 sm:px-8 sm:py-12">
        <div className="w-full max-w-md">{children}</div>
      </main>

      <footer
        data-slot="app-footer"
        className="shrink-0 border-t border-border bg-[var(--surface-footer)] px-5 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom,0px))] text-center inset-shadow-ui-surface sm:px-8"
      >
        <div className="mx-auto flex max-w-lg flex-col items-center gap-1.5 text-[13px] text-muted-foreground">
          <NadiLogo size="sm" tone="muted" />
          <p className="text-balance">{SITE_METADATA.footerSummary}</p>
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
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
    </div>
  )
}
