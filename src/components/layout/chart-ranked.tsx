'use client'

import { CheckIcon } from '@phosphor-icons/react'
import { Toggle } from '@/components/ui/toggle'
import { cn } from '@/lib/utils'

export type RankedItem = {
  id: string
  label: string
  value: number
  valueText: string
  detail?: string
}

function RankedRow({ item, max, selected }: { item: RankedItem; max: number; selected: boolean }) {
  return (
    <span className="flex w-full min-w-0 flex-col gap-1.5 text-left">
      <span className="flex items-baseline justify-between gap-3">
        <span className="flex min-w-0 items-center gap-1.5 text-sm font-medium">
          {selected ? <CheckIcon aria-hidden="true" weight="bold" /> : null}
          <span className="truncate">{item.label}</span>
        </span>
        <span className="shrink-0 text-sm font-medium tabular-nums">{item.valueText}</span>
      </span>
      <span aria-hidden="true" className="block h-2 w-full">
        <span
          className="block h-full min-w-1 rounded-r-[4px] bg-chart-1"
          style={{ width: `${max > 0 ? (item.value / max) * 100 : 0}%` }}
        />
      </span>
      {item.detail ? (
        <span className="text-xs font-normal text-muted-foreground">{item.detail}</span>
      ) : null}
    </span>
  )
}

export function ChartRanked({
  items,
  ariaLabel,
  selectedId,
  onSelect
}: {
  items: RankedItem[]
  ariaLabel: string
  selectedId?: string | null
  onSelect?: (id: string | null) => void
}) {
  const max = Math.max(0, ...items.map((item) => item.value))
  return (
    <ul aria-label={ariaLabel} className="flex flex-col gap-1">
      {items.map((item) => {
        const selected = item.id === selectedId
        return (
          <li key={item.id}>
            {onSelect ? (
              <Toggle
                pressed={selected}
                onPressedChange={() => onSelect(selected ? null : item.id)}
                className={cn(
                  'h-auto min-h-11 w-full justify-start px-2 py-2 whitespace-normal',
                  selectedId && !selected && 'opacity-60'
                )}
              >
                <RankedRow item={item} max={max} selected={selected} />
              </Toggle>
            ) : (
              <div className="px-2 py-2">
                <RankedRow item={item} max={max} selected={false} />
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
