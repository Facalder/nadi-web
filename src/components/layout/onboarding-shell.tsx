import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { NadiLogo } from '@/components/layout/nadi-logo'
import { Progress } from '@/components/ui/progress'
import { ROUTES } from '@/shared/routes'

type OnboardingShellProps = {
  step: number
  totalSteps: number
  progressLabel: string
  onExitRequest?: () => void
  footer?: ReactNode
  children: ReactNode
}

function CloseIcon() {
  return (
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
  )
}

export function OnboardingShell({
  step,
  totalSteps,
  progressLabel,
  onExitRequest,
  footer,
  children
}: OnboardingShellProps) {
  const percent = Math.round((step / totalSteps) * 100)
  const exitClassName =
    'inline-flex size-10 items-center justify-center rounded-lg text-foreground transition-[color,background-color,transform,opacity] duration-150 hover:bg-accent active:duration-75 active:scale-[0.95] active:opacity-75'

  return (
    <div className="flex min-h-dvh w-full flex-col bg-background">
      <header
        data-slot="app-header"
        className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-border bg-background/85 px-5 backdrop-blur-xl sm:px-8"
      >
        {onExitRequest ? (
          <Button
            variant="ghost"
            type="button"
            onClick={onExitRequest}
            aria-label="Kembali ke beranda"
            className="h-auto px-0 hover:bg-transparent inline-flex min-h-9 items-center rounded-lg transition-transform duration-150 active:duration-75 active:scale-[0.97]"
          >
            <NadiLogo />
          </Button>
        ) : (
          <Link
            href={ROUTES.HOME}
            className="inline-flex min-h-9 items-center rounded-lg transition-transform duration-150 active:duration-75 active:scale-[0.97]"
          >
            <NadiLogo />
          </Link>
        )}

        <div className="hidden w-full max-w-xs flex-col gap-1.5 sm:flex">
          <div className="flex items-center justify-between gap-2 text-[13px] text-muted-foreground">
            <span className="truncate">{progressLabel}</span>
            <span className="type-numeric shrink-0 font-medium text-foreground">
              {step} dari {totalSteps}
            </span>
          </div>
          <Progress value={percent} aria-label={progressLabel} />
        </div>

        {onExitRequest ? (
          <Button
            variant="ghost"
            type="button"
            onClick={onExitRequest}
            aria-label="Keluar dari penyiapan"
            className={cn('h-auto px-0 hover:bg-transparent', exitClassName)}
          >
            <CloseIcon />
          </Button>
        ) : (
          <Link href={ROUTES.HOME} aria-label="Kembali ke beranda" className={exitClassName}>
            <CloseIcon />
          </Link>
        )}
      </header>

      <main className="flex flex-1 flex-col items-center justify-center overflow-x-clip px-5 pt-8 pb-16 sm:px-8">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-7">
          <div className="flex flex-col gap-1.5 sm:hidden">
            <div className="flex items-center justify-between gap-2 text-[13px] text-muted-foreground">
              <span>{progressLabel}</span>
              <span className="type-numeric font-medium text-foreground">
                {step} dari {totalSteps}
              </span>
            </div>
            <Progress value={percent} aria-label={progressLabel} />
          </div>

          {children}
        </div>
      </main>

      {footer && (
        <div
          data-slot="app-footer"
          className="sticky bottom-0 z-20 border-t border-border bg-background/85 backdrop-blur-xl"
        >
          <div className="mx-auto w-full max-w-2xl px-5 pt-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom,0px))] sm:px-0">
            {footer}
          </div>
        </div>
      )}
    </div>
  )
}
