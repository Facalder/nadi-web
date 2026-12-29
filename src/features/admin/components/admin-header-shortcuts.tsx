'use client'

import Link from 'next/link'
import {
  ArrowsClockwiseIcon,
  EnvelopeSimpleIcon,
  PulseIcon,
  WrenchIcon
} from '@phosphor-icons/react'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { Separator } from '@/components/ui/separator'
import { ROUTES } from '@/shared/routes'
import { useRunMonitoringMutation } from '../hooks/use-monitoring'
import { ControlsHoverCard, RunCheckHoverCard } from './admin-shortcut-hover-cards'
import { BroadcastsHoverCard } from './broadcasts-hover-card'
import { MonitoringHoverCard } from './monitoring-hover-card'

export function AdminHeaderShortcuts() {
  return (
    <>
      <RunCheckHoverCard />
      <Separator
        orientation="vertical"
        className="mx-0.5 hidden h-5 self-center @2xl/header:block"
      />
      <MonitoringHoverCard />
      <ControlsHoverCard />
      <BroadcastsHoverCard />
    </>
  )
}

export function AdminHeaderMobileItems() {
  const runCheck = useRunMonitoringMutation()
  return (
    <>
      <DropdownMenuItem disabled={runCheck.isPending} onClick={() => runCheck.mutate()}>
        <ArrowsClockwiseIcon weight="duotone" aria-hidden="true" />
        <span>{runCheck.isPending ? 'Memeriksa…' : 'Periksa Sekarang'}</span>
      </DropdownMenuItem>
      <DropdownMenuItem render={<Link href={ROUTES.ADMIN_MONITORING} />}>
        <PulseIcon weight="duotone" aria-hidden="true" />
        <span>Pemantauan</span>
      </DropdownMenuItem>
      <DropdownMenuItem render={<Link href={ROUTES.ADMIN_CONTROLS} />}>
        <WrenchIcon weight="duotone" aria-hidden="true" />
        <span>Kontrol Platform</span>
      </DropdownMenuItem>
      <DropdownMenuItem render={<Link href={ROUTES.ADMIN_BROADCASTS} />}>
        <EnvelopeSimpleIcon weight="duotone" aria-hidden="true" />
        <span>Email Pemilik</span>
      </DropdownMenuItem>
    </>
  )
}
