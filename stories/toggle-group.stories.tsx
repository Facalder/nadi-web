import { useState } from 'react'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

export const GrupToggle = () => {
  const [range, setRange] = useState<string[]>(['harian'])

  return (
    <div className="mx-auto w-fit rounded-2xl border border-border bg-card p-4">
      <ToggleGroup variant="outline" size="lg" spacing={0} value={range} onValueChange={setRange}>
        <ToggleGroupItem value="harian">Harian</ToggleGroupItem>
        <ToggleGroupItem value="mingguan">Mingguan</ToggleGroupItem>
        <ToggleGroupItem value="bulanan">Bulanan</ToggleGroupItem>
      </ToggleGroup>
    </div>
  )
}
