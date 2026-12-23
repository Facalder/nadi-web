import { useState } from 'react'
import { Label } from '@/components/ui/label'
import { Slider } from '@/components/ui/slider'

export const PenggeserPersentase = () => {
  const [margin, setMargin] = useState<number[]>([25])

  return (
    <div className="mx-auto flex max-w-sm flex-col gap-4 rounded-2xl border border-border bg-card p-4">
      <div className="flex items-center justify-between">
        <Label>Margin Keuntungan Target</Label>
        <span className="type-mono text-sm">{margin[0]}%</span>
      </div>
      <Slider
        value={margin}
        max={60}
        min={5}
        onValueChange={(next) => setMargin(Array.isArray(next) ? [...next] : [next])}
      />
    </div>
  )
}
