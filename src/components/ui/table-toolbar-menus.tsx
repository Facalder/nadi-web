'use client'

import * as React from 'react'
import { ArrowsDownUpIcon, ColumnsIcon, FunnelIcon } from '@phosphor-icons/react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

export type TableSortOption = { value: string; label: string }
export type TableColumnOption = { id: string; label: string; visible: boolean }

export function ToolbarTip({ label, trigger }: { label: string; trigger: React.ReactElement }) {
  return (
    <Tooltip>
      <TooltipTrigger render={trigger} />
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

export function ToolbarSortMenu({
  options,
  value,
  direction,
  onChange,
  onDirectionChange
}: {
  options: TableSortOption[]
  value?: string
  direction: 'asc' | 'desc'
  onChange: (value: string) => void
  onDirectionChange?: (direction: 'asc' | 'desc') => void
}) {
  return (
    <DropdownMenu>
      <ToolbarTip
        label="Urutkan"
        trigger={
          <DropdownMenuTrigger
            render={
              <Button type="button" variant="outline" size="icon" aria-label="Urutkan data" />
            }
          >
            <ArrowsDownUpIcon weight="duotone" aria-hidden="true" />
          </DropdownMenuTrigger>
        }
      />
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Urutkan berdasarkan</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={value} onValueChange={(next) => onChange(String(next))}>
            {options.map((option) => (
              <DropdownMenuRadioItem key={option.value} value={option.value}>
                {option.label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        {onDirectionChange && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuLabel>Arah</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                value={direction}
                onValueChange={(next) => onDirectionChange(next === 'desc' ? 'desc' : 'asc')}
              >
                <DropdownMenuRadioItem value="asc">Menaik (A–Z)</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="desc">Menurun (Z–A)</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuGroup>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function ToolbarColumnMenu({
  columns,
  onToggle
}: {
  columns: TableColumnOption[]
  onToggle: (id: string) => void
}) {
  return (
    <DropdownMenu>
      <ToolbarTip
        label="Kolom"
        trigger={
          <DropdownMenuTrigger
            render={
              <Button type="button" variant="outline" size="icon" aria-label="Atur kolom tabel" />
            }
          >
            <ColumnsIcon weight="duotone" aria-hidden="true" />
          </DropdownMenuTrigger>
        }
      />
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Tampilkan kolom</DropdownMenuLabel>
          {columns.map((column) => (
            <DropdownMenuCheckboxItem
              key={column.id}
              checked={column.visible}
              onCheckedChange={() => onToggle(column.id)}
            >
              {column.label}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function ToolbarFilterPopover({
  content,
  activeCount,
  onReset
}: {
  content: React.ReactNode
  activeCount: number
  onReset?: () => void
}) {
  const active = activeCount > 0
  return (
    <Popover>
      <ToolbarTip
        label={active ? `Filter (${activeCount} aktif)` : 'Filter'}
        trigger={
          <PopoverTrigger
            render={
              <Button
                type="button"
                variant="outline"
                aria-label={active ? `Filter aktif (${activeCount})` : 'Filter data'}
                className={
                  active
                    ? 'h-9 gap-1.5 rounded-lg border-primary/40 bg-primary/[0.06] px-2.5 text-primary hover:bg-primary/10'
                    : 'size-9 rounded-lg p-0'
                }
              />
            }
          >
            <FunnelIcon weight="duotone" aria-hidden="true" />
            {active && (
              <Badge variant="default" className="type-numeric h-5 min-w-5 px-1.5 text-xs">
                {activeCount}
              </Badge>
            )}
          </PopoverTrigger>
        }
      />
      <PopoverContent align="end" className="w-60">
        {content}
        {active && onReset && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onReset}
            className="w-full justify-center"
          >
            Reset Filter
          </Button>
        )}
      </PopoverContent>
    </Popover>
  )
}
