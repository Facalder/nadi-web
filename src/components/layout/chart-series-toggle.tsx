'use client'

import { useState } from 'react'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

export type ChartSeries = { key: string; label: string; color: string }

export function useVisibleSeries(series: ReadonlyArray<{ key: string }>) {
  return useState<string[]>(() => series.map((item) => item.key))
}

export function ChartSeriesToggle({
  label,
  series,
  visible,
  onChange
}: {
  label: string
  series: ReadonlyArray<ChartSeries>
  visible: readonly string[]
  onChange: (next: string[]) => void
}) {
  return (
    <ToggleGroup
      multiple
      aria-label={label}
      value={[...visible]}
      onValueChange={(next) => {
        if (next.length) onChange(next as string[])
      }}
    >
      {series.map((item) => (
        <ToggleGroupItem key={item.key} value={item.key} className="gap-1.5">
          <span
            aria-hidden="true"
            className="size-2.5 rounded-[3px]"
            style={{ background: visible.includes(item.key) ? item.color : 'var(--border)' }}
          />
          <span className={visible.includes(item.key) ? undefined : 'line-through'}>
            {item.label}
          </span>
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
