import { FunnelIcon, StarIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import { Toggle } from '@/components/ui/toggle'

export const TombolToggle = () => {
  const [starred, setStarred] = useState(true)

  return (
    <div className="mx-auto flex max-w-md flex-wrap items-center gap-3 rounded-2xl border border-border bg-card p-4">
      <Toggle pressed={starred} onPressedChange={setStarred} aria-label="Favorit produk" size="lg">
        <StarIcon aria-hidden="true" />
        <span>Favorit</span>
      </Toggle>
      <Toggle variant="outline" size="lg">
        <FunnelIcon aria-hidden="true" />
        <span>Stok Kritis</span>
      </Toggle>
      <Toggle variant="outline" size="sm">
        SM
      </Toggle>
    </div>
  )
}
