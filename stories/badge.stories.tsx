import { CheckCircleIcon, ClockIcon, WarningCircleIcon } from '@phosphor-icons/react'
import { Badge } from '@/components/ui/badge'

export const VarianStatus = () => {
  return (
    <div className="mx-auto flex max-w-xl flex-wrap items-center gap-3">
      <Badge variant="default">
        <CheckCircleIcon data-icon="inline-start" aria-hidden="true" />
        <span>Lunas</span>
      </Badge>
      <Badge variant="secondary">
        <ClockIcon data-icon="inline-start" aria-hidden="true" />
        <span>Menunggu</span>
      </Badge>
      <Badge variant="outline">Tunai</Badge>
      <Badge variant="destructive">
        <WarningCircleIcon data-icon="inline-start" aria-hidden="true" />
        <span>Stok Habis</span>
      </Badge>
      <Badge variant="ghost">Draft</Badge>
    </div>
  )
}
