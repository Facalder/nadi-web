'use client'

import { useEffect, useState } from 'react'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

const APPEAR_DELAY_MS = 200
const HANDOVER_MS = 150
const SLOW_STAGES_MS = [1500, 4000] as const
const LOADING_MESSAGES = [
  'Memuat data…',
  'Mengambil data terbaru…',
  'Masih memuat, koneksi agak lambat…'
] as const

export type LoadingVariant = 'rows' | 'table' | 'cards' | 'board'

const session = { startedAt: 0, mounted: 0, endedAt: 0 }

function beginLoading() {
  const now = Date.now()
  const continuing = session.mounted > 0 || now - session.endedAt < HANDOVER_MS
  const startedAt = continuing ? session.startedAt : now
  return { startedAt, elapsed: now - startedAt }
}

function useLoadingTimeline() {
  const [{ startedAt, elapsed }] = useState(beginLoading)
  const [stage, setStage] = useState(() => SLOW_STAGES_MS.filter((ms) => elapsed >= ms).length)

  useEffect(() => {
    session.startedAt = startedAt
    session.mounted += 1
    const timers = SLOW_STAGES_MS.map((ms, index) =>
      window.setTimeout(() => setStage(index + 1), Math.max(0, startedAt + ms - Date.now()))
    )
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer))
      session.mounted -= 1
      session.endedAt = Date.now()
    }
  }, [startedAt])

  return { delayMs: Math.max(0, APPEAR_DELAY_MS - elapsed), message: LOADING_MESSAGES[stage] }
}

function repeat(count: number, className: string) {
  return Array.from({ length: count }, (_, index) => <Skeleton key={index} className={className} />)
}

function LoadingShape({ variant, rows }: { variant: LoadingVariant; rows: number }) {
  if (variant === 'cards') {
    return (
      <div className="@container">
        <div className="grid grid-cols-2 gap-2.5 @md:grid-cols-3 @xl:grid-cols-4">
          {repeat(8, 'h-36 w-full rounded-xl')}
        </div>
      </div>
    )
  }
  if (variant === 'board') {
    return (
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className={index === 0 ? 'flex flex-col gap-3' : 'hidden lg:block'}>
            <Skeleton className="mb-3 h-7 w-32" />
            <Skeleton className="h-44 w-full rounded-xl" />
          </div>
        ))}
      </div>
    )
  }
  if (variant === 'table') {
    return (
      <Card className="gap-0 overflow-hidden p-0">
        <div className="border-b border-border p-3">
          <Skeleton className="h-4 w-1/3" />
        </div>
        {Array.from({ length: rows }, (_, index) => (
          <div key={index} className="flex items-center gap-4 border-b border-border p-3.5">
            <Skeleton className="h-5 flex-[2]" />
            <Skeleton className="h-5 flex-1" />
            <Skeleton className="hidden h-5 flex-1 sm:block" />
            <Skeleton className="size-7" />
          </div>
        ))}
      </Card>
    )
  }
  return <Card className="flex flex-col gap-3 p-5">{repeat(rows, 'h-9 w-full rounded-lg')}</Card>
}

export function DataLoadingState({
  rows = 4,
  variant = 'rows'
}: {
  rows?: number
  variant?: LoadingVariant
}) {
  const { delayMs, message } = useLoadingTimeline()
  return (
    <div
      role="status"
      aria-live="polite"
      className="loading-appear flex flex-col gap-2"
      style={{ animationDelay: `${delayMs}ms` }}
    >
      <span className="text-xs font-medium text-muted-foreground">{message}</span>
      <LoadingShape variant={variant} rows={rows} />
    </div>
  )
}
