'use client'

import Link from 'next/link'
import { NadiLogo } from '@/components/layout/nadi-logo'
import { Badge } from '@/components/ui/badge'
import { SidebarHeader, SidebarTrigger, useSidebar } from '@/components/ui/sidebar'
import { ROUTES } from '@/shared/routes'

export function AdminSidebarBrand() {
  const { setOpenMobile } = useSidebar()
  return (
    <SidebarHeader className="h-14 flex-row items-center gap-1 border-b border-sidebar-border px-2.5 py-0 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-1.5">
      <Link
        href={ROUTES.ADMIN}
        aria-label="Nadi Admin, buka Panel Platform"
        onClick={() => setOpenMobile(false)}
        className="flex min-h-9 min-w-0 flex-1 items-center gap-2 rounded-lg px-1.5 transition-colors duration-150 ease-[var(--ease-spring)] hover:bg-sidebar-accent active:scale-[0.98] active:duration-75 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none group-data-[collapsible=icon]:size-9 group-data-[collapsible=icon]:flex-none group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
      >
        <NadiLogo wordmarkClassName="group-data-[collapsible=icon]:hidden" />
        <Badge variant="secondary" className="group-data-[collapsible=icon]:hidden">
          Admin
        </Badge>
      </Link>
      <SidebarTrigger className="size-9 shrink-0 group-data-[collapsible=icon]:hidden" />
    </SidebarHeader>
  )
}
