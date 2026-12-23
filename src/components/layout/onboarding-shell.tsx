import Link from 'next/link'
import type { ReactNode } from 'react'
import { ThemeToggle } from '@/components/layout/theme-toggle'
import { buttonVariants } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { ROUTES } from '@/shared/routes'
import { cn } from 'cn'

type OnboardingShellProps = {
  step: number
  totalSteps: number
  progressLabel: string
  preview?: ReactNode
  footer?: ReactNode
  children: ReactNode
}

export function OnboardingShell({
  step,
  totalSteps,
  progressLabel,
  preview,
  footer,
  children
}: OnboardingShellProps) {
  const percent = Math.round((step / totalSteps) * 100)

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="sticky top-0 z-20 h-16 border-b border-border bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex h-full w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link
            href={ROUTES.HOME}
            className="font-heading text-lg font-bold tracking-normal text-foreground"
          >
            Nadi
          </Link>

          <div className="hidden w-full max-w-xs flex-col gap-1.5 sm:flex">
            <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>{progressLabel}</span>
              <span className="type-numeric font-medium text-foreground">
                {step}/{totalSteps}
              </span>
            </div>
            <Progress value={percent} aria-label={progressLabel} />
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle compact />
            <Link
              href={ROUTES.LOGIN}
              className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }))}
            >
              Keluar
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
        <div className="mb-6 flex flex-col gap-1.5 sm:hidden">
          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>{progressLabel}</span>
            <span className="type-numeric font-medium text-foreground">
              {step}/{totalSteps}
            </span>
          </div>
          <Progress value={percent} aria-label={progressLabel} />
        </div>

        {preview ? (
          <div className="grid flex-1 gap-8 lg:grid-cols-12 lg:items-start">
            <div className="min-w-0 lg:col-span-7">{children}</div>
            <aside
              aria-label="Pratinjau ruang kerja"
              className="hidden lg:sticky lg:top-24 lg:col-span-5 lg:block"
            >
              {preview}
            </aside>
          </div>
        ) : (
          <div className="mx-auto w-full max-w-xl">{children}</div>
        )}
      </main>

      {footer && (
        <div className="sticky bottom-0 z-20 border-t border-border bg-background/95 backdrop-blur-md">
          <div className="mx-auto w-full max-w-6xl px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] sm:px-6 lg:px-8">
            {footer}
          </div>
        </div>
      )}
    </div>
  )
}
