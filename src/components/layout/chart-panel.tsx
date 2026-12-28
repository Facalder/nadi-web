'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChartBarIcon, TableIcon } from '@phosphor-icons/react'
import { DataEmptyState, DataErrorState, StaleDataNotice } from '@/components/layout/state-views'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table'
import { cn } from '@/lib/utils'

export type ChartTableData = { columns: string[]; rows: string[][] }
export type ChartQueryState = {
  isPending: boolean
  isError: boolean
  isFetching: boolean
  hasData: boolean
  onRetry: () => void
}
export type ChartEmpty = { title: string; description: string; action?: ReactNode }

function NearViewport({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [near, setNear] = useState(false)
  useEffect(() => {
    const node = ref.current
    if (!node) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        setNear(true)
        observer.disconnect()
      },
      { rootMargin: '400px' }
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  return (
    <div ref={ref} className="h-full">
      {near ? children : <Skeleton className="size-full rounded-xl" />}
    </div>
  )
}

function ChartDataTable({ caption, table }: { caption: string; table: ChartTableData }) {
  return (
    <Table>
      <TableCaption className="sr-only">{caption}</TableCaption>
      <TableHeader>
        <TableRow>
          {table.columns.map((column) => (
            <TableHead key={column}>{column}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {table.rows.map((row) => (
          <TableRow key={row[0]}>
            {row.map((cell, index) => (
              <TableCell key={table.columns[index]} className="tabular-nums">
                {cell}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

function ChartBody({
  title,
  table,
  state,
  empty,
  plot,
  showTable,
  children
}: {
  title: string
  table: ChartTableData
  state: ChartQueryState
  empty?: ChartEmpty | null
  plot: boolean
  showTable: boolean
  children: ReactNode
}) {
  if (!state.hasData && state.isError) return <DataErrorState onRetry={state.onRetry} />
  if (!state.hasData) return <Skeleton className="h-64 rounded-xl" />
  if (empty) return <DataEmptyState {...empty} />
  if (showTable) {
    return (
      <div className={cn('overflow-auto', plot ? 'h-64' : 'max-h-96')}>
        <ChartDataTable caption={title} table={table} />
      </div>
    )
  }
  if (!plot) return <div>{children}</div>
  return (
    <div className="h-64">
      <NearViewport>{children}</NearViewport>
    </div>
  )
}

export function ChartPanel({
  title,
  insight,
  controls,
  table,
  state,
  empty,
  plot = false,
  transitionKey,
  className,
  children
}: {
  title: string
  insight?: string | null
  controls?: ReactNode
  table: ChartTableData
  state: ChartQueryState
  empty?: ChartEmpty | null
  plot?: boolean
  transitionKey?: string
  className?: string
  children: ReactNode
}) {
  const [showTable, setShowTable] = useState(false)
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>
          <h2 className="text-base font-semibold">{title}</h2>
        </CardTitle>
        {insight ? <CardDescription className="text-sm">{insight}</CardDescription> : null}
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex min-h-9 flex-wrap items-center justify-between gap-2">
          <div className="flex max-w-full min-w-0 flex-wrap items-center gap-2">{controls}</div>
          <Button
            type="button"
            variant="ghost"
            className="ml-auto gap-1.5"
            aria-pressed={showTable}
            disabled={!state.hasData || Boolean(empty)}
            onClick={() => setShowTable((value) => !value)}
          >
            {showTable ? <ChartBarIcon aria-hidden="true" /> : <TableIcon aria-hidden="true" />}
            <span>{showTable ? 'Lihat grafik' : 'Lihat angka'}</span>
          </Button>
        </div>
        {state.isError && state.hasData ? <StaleDataNotice onRetry={state.onRetry} /> : null}
        <div
          aria-busy={state.isFetching}
          className={cn(
            'transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.32,0.72,0,1)]',
            state.isFetching && state.hasData && !state.isError && 'scale-[0.992] opacity-55'
          )}
        >
          <div
            key={`${showTable ? 'table' : 'chart'}-${transitionKey ?? 'default'}`}
            className="chart-filter-enter"
          >
            <ChartBody
              title={title}
              table={table}
              state={state}
              empty={empty}
              plot={plot}
              showTable={showTable}
            >
              {children}
            </ChartBody>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
