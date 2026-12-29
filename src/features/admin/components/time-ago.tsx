'use client'

import { useNow } from '@/hooks/use-now'
import { formatDateTimeId } from '@/shared/format'
import { formatAgo } from '@/shared/monitoring-format'

export function TimeAgo({ value }: { value: string }) {
  const now = useNow()
  return (
    <time dateTime={value} title={formatDateTimeId(value)}>
      {formatAgo(value, now)}
    </time>
  )
}
