'use client'

import { useState } from 'react'
import { FunnelSimpleIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

const ALL = '__all__'

export function OverviewCategoryFilter({
  categories,
  selected,
  onSelect
}: {
  categories: string[]
  selected: string | null
  onSelect: (category: string | null) => void
}) {
  const [open, setOpen] = useState(false)
  if (categories.length < 2 && !selected) return null
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={<Button type="button" variant={selected ? 'secondary' : 'outline'} />}
      >
        <FunnelSimpleIcon aria-hidden="true" data-icon="inline-start" />
        <span>{selected ? 'Filter (1)' : 'Filter'}</span>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-56 gap-2 p-2">
        <p className="px-1 text-xs font-medium text-muted-foreground">Kategori menu</p>
        <ToggleGroup
          orientation="vertical"
          aria-label="Kategori menu"
          className="max-h-64 w-full overflow-y-auto"
          value={[selected ?? ALL]}
          onValueChange={(values) => {
            const next = values[0] as string | undefined
            onSelect(!next || next === ALL ? null : next)
            setOpen(false)
          }}
        >
          <ToggleGroupItem value={ALL} className="justify-start">
            Semua kategori
          </ToggleGroupItem>
          {categories.map((category) => (
            <ToggleGroupItem key={category} value={category} className="justify-start">
              {category}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </PopoverContent>
    </Popover>
  )
}
