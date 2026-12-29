import {
  ClockIcon,
  DatabaseIcon,
  EnvelopeSimpleIcon,
  LightningIcon,
  RobotIcon
} from '@phosphor-icons/react'
import { TableStatusBadge, type TableStatusTone } from '@/components/layout/owner-table-cells'
import { Item, ItemContent, ItemMedia } from '@/components/ui/item'
import { SERVICE_LABELS, SERVICE_STATUS_LABELS } from '@/shared/monitoring-format'
import type { SystemServiceDto, SystemServiceStatus } from '@/shared/monitoring-schemas'
import { cn } from 'cn'

const SERVICE_ICONS: Record<SystemServiceDto['key'], typeof ClockIcon> = {
  database: DatabaseIcon,
  cache: LightningIcon,
  schedule: ClockIcon,
  email: EnvelopeSimpleIcon,
  assistant: RobotIcon
}

const SERVICE_TONES: Record<SystemServiceStatus, TableStatusTone> = {
  ok: 'active',
  degraded: 'danger',
  late: 'danger',
  unconfigured: 'warn',
  paused: 'warn'
}

const SERVICE_ICON_CLASSES: Record<SystemServiceStatus, string> = {
  ok: 'bg-success/10 text-success',
  degraded: 'bg-destructive/10 text-destructive',
  late: 'bg-destructive/10 text-destructive',
  unconfigured: 'bg-warning/10 text-warning',
  paused: 'bg-warning/10 text-warning'
}

export function SystemServices({ services }: { services: readonly SystemServiceDto[] }) {
  return (
    <ul
      aria-label="Status layanan"
      className="grid grid-cols-1 gap-3 @xl/main:grid-cols-2 @4xl/main:grid-cols-6"
    >
      {services.map((service, index) => {
        const Icon = SERVICE_ICONS[service.key]
        const isPrimaryRow = index < 2
        return (
          <li
            key={service.key}
            className={cn(
              isPrimaryRow ? '@4xl/main:col-span-3' : '@4xl/main:col-span-2',
              index === 4 && '@xl/main:col-span-2 @4xl/main:col-span-2'
            )}
          >
            <Item variant="outline" className="h-full flex-nowrap items-start gap-3.5 p-4">
              <ItemMedia
                variant="icon"
                className={cn(
                  'size-9 rounded-lg [&_svg]:size-5',
                  SERVICE_ICON_CLASSES[service.status]
                )}
              >
                <Icon weight="duotone" aria-hidden="true" />
              </ItemMedia>
              <ItemContent className="min-w-0">
                <span className="flex items-start justify-between gap-2">
                  <span className="text-sm font-medium text-foreground">
                    {SERVICE_LABELS[service.key]}
                  </span>
                  <TableStatusBadge
                    tone={SERVICE_TONES[service.status]}
                    label={SERVICE_STATUS_LABELS[service.status]}
                    className="shrink-0"
                  />
                </span>
                <span className="text-sm text-muted-foreground">{service.detail}</span>
              </ItemContent>
            </Item>
          </li>
        )
      })}
    </ul>
  )
}
