'use client'

import { ArrowsClockwiseIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { useRunMonitoringMutation } from '../hooks/use-monitoring'

export function RunCheckButton() {
  const run = useRunMonitoringMutation()
  return (
    <Button type="button" disabled={run.isPending} onClick={() => run.mutate()}>
      {run.isPending ? (
        <Spinner data-icon="inline-start" aria-hidden="true" />
      ) : (
        <ArrowsClockwiseIcon data-icon="inline-start" aria-hidden="true" />
      )}
      <span>{run.isPending ? 'Memeriksa…' : 'Periksa Sekarang'}</span>
    </Button>
  )
}
