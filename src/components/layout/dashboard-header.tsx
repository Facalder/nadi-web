'use client'

import Link from 'next/link'
import { Fragment, useState } from 'react'
import {
  ArrowsClockwiseIcon,
  CheckCircleIcon,
  ClockCounterClockwiseIcon,
  DotsThreeIcon,
  MagnifyingGlassIcon,
  QuestionIcon,
  WalletIcon
} from '@phosphor-icons/react'
import {
  getShiftLabel,
  HeaderAssistantButton,
  HeaderHelpButton,
  HeaderHelpSheet,
  HeaderQuickTools,
  HeaderTodayStatus
} from '@/components/layout/dashboard-header-status'
import {
  resolveBreadcrumbTrail,
  resolvePageMeta,
  type BreadcrumbEntry
} from '@/components/layout/dashboard-page-meta'
import { HeaderApprovalsPeek } from '@/components/layout/header-quick-peeks'
import { useQuickActions } from '@/components/layout/quick-action-context'
import type { HeaderStatus } from '@/components/layout/use-header-status'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator
} from '@/components/ui/breadcrumb'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { SidebarTrigger, useSidebar } from '@/components/ui/sidebar'
import { Separator } from '@/components/ui/separator'
import { AdminAlertBell, AdminHeaderMobileItems, AdminHeaderShortcuts } from '@/features/admin'
import { ScanResultDialog } from '@/features/approvals'
import { NotificationBell } from '@/features/notifications'
import {
  useDashboardRoleSlug,
  useDashboardRoutes
} from '@/components/layout/dashboard-route-context'
import { formatBadgeCount, formatIdr } from '@/shared/format'
import { cn } from 'cn'

function HeaderMobileMenu({
  status,
  isSuperAdmin,
  onOpenCommand,
  onOpenHelp
}: {
  status: HeaderStatus
  isSuperAdmin: boolean
  onOpenCommand: () => void
  onOpenHelp: () => void
}) {
  const routes = useDashboardRoutes()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Aksi cepat lainnya"
            className="shrink-0 @4xl/header:hidden"
          />
        }
      >
        <DotsThreeIcon weight="duotone" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuGroup>
          <DropdownMenuItem onClick={onOpenCommand}>
            <MagnifyingGlassIcon weight="duotone" aria-hidden="true" />
            <span>Cari & Aksi Cepat</span>
          </DropdownMenuItem>
          {isSuperAdmin && <AdminHeaderMobileItems />}
          {status.canScanAi && (
            <DropdownMenuItem disabled={status.scanPending} onClick={status.triggerScan}>
              <ArrowsClockwiseIcon weight="duotone" aria-hidden="true" />
              <span>{status.scanPending ? 'Memeriksa…' : 'Cek Kondisi Toko'}</span>
            </DropdownMenuItem>
          )}
          {status.canReadAi && (
            <DropdownMenuItem render={<Link href={routes.APPROVALS} />}>
              <CheckCircleIcon weight="duotone" aria-hidden="true" />
              <span>
                Perlu Keputusan
                {status.pendingApprovalsCount > 0
                  ? ` (${formatBadgeCount(status.pendingApprovalsCount)})`
                  : ''}
              </span>
            </DropdownMenuItem>
          )}
          {status.canReadRevenue && (
            <DropdownMenuItem render={<Link href={status.revenueHref} />}>
              <WalletIcon weight="duotone" aria-hidden="true" />
              <span>
                Omzet hari ini
                {status.revenueIdr === null ? '' : `: ${formatIdr(status.revenueIdr)}`}
              </span>
            </DropdownMenuItem>
          )}
          {status.canReadShift && (
            <DropdownMenuItem render={<Link href={routes.SHIFTS} />}>
              <ClockCounterClockwiseIcon weight="duotone" aria-hidden="true" />
              <span>
                {status.hasOpenShift === null
                  ? 'Riwayat Shift'
                  : `Shift ${getShiftLabel(status.hasOpenShift).toLowerCase()}`}
              </span>
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onClick={onOpenHelp}>
            <QuestionIcon weight="duotone" aria-hidden="true" />
            <span>Bantuan halaman ini</span>
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function HeaderBreadcrumb({
  crumbs,
  showTrigger
}: {
  crumbs: readonly BreadcrumbEntry[]
  showTrigger: boolean
}) {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden sm:gap-2.5">
      {showTrigger && <SidebarTrigger className="size-9 shrink-0" />}
      <Breadcrumb className="min-w-0 flex-1">
        <BreadcrumbList className="flex-nowrap">
          {crumbs.map((crumb, idx) => {
            const isLast = idx === crumbs.length - 1
            return (
              <Fragment key={crumb.label}>
                {idx > 0 && <BreadcrumbSeparator className="hidden shrink-0 @6xl/header:block" />}
                <BreadcrumbItem
                  className={cn(
                    'min-w-0',
                    isLast ? 'min-w-0 flex-1' : 'hidden max-w-36 shrink @6xl/header:inline-flex'
                  )}
                >
                  {crumb.href ? (
                    <BreadcrumbLink render={<Link href={crumb.href} />} className="truncate">
                      {crumb.label}
                    </BreadcrumbLink>
                  ) : (
                    <BreadcrumbPage className="block truncate font-medium">
                      {crumb.label}
                    </BreadcrumbPage>
                  )}
                </BreadcrumbItem>
              </Fragment>
            )
          })}
        </BreadcrumbList>
      </Breadcrumb>
    </div>
  )
}

export function DashboardHeader({
  pathname,
  status,
  isSuperAdmin,
  chatOpen = false,
  notificationsOpen = false,
  revenueOpen = false,
  approvalsOpen = false,
  onToggleChat,
  onToggleNotifications,
  onToggleRevenue,
  onToggleApprovals
}: {
  pathname: string
  status: HeaderStatus
  isSuperAdmin: boolean
  chatOpen?: boolean
  notificationsOpen?: boolean
  revenueOpen?: boolean
  approvalsOpen?: boolean
  onToggleChat?: () => void
  onToggleNotifications?: () => void
  onToggleRevenue?: () => void
  onToggleApprovals?: () => void
}) {
  const { isMobile, state } = useSidebar()
  const roleSlug = useDashboardRoleSlug()
  const { openCommandPalette } = useQuickActions()
  const [helpOpen, setHelpOpen] = useState(false)
  const meta = resolvePageMeta(pathname)
  const crumbs = resolveBreadcrumbTrail(pathname, roleSlug)
  const showTrigger = isMobile || state === 'collapsed'

  return (
    <>
      <header
        data-slot="app-header"
        className="@container/header sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border bg-background/85 px-4 backdrop-blur-md sm:px-6 lg:px-8"
      >
        <HeaderBreadcrumb crumbs={crumbs} showTrigger={showTrigger} />

        <div className="flex shrink-0 items-center gap-1.5">
          <HeaderQuickTools
            status={status}
            showSearch={status.hasWorkspace || isSuperAdmin}
            onOpenCommand={openCommandPalette}
          />
          {status.hasWorkspace &&
            (status.canReadShift || status.canReadRevenue || status.canReadAi) && (
              <Separator
                orientation="vertical"
                className="mx-0.5 hidden h-5 self-center @lg/header:block"
              />
            )}
          <HeaderTodayStatus
            status={status}
            revenueOpen={revenueOpen}
            onToggleRevenue={onToggleRevenue}
          />
          {status.canReadAi && (
            <HeaderApprovalsPeek
              count={status.pendingApprovalsCount}
              open={approvalsOpen}
              onToggle={onToggleApprovals}
            />
          )}
          {isSuperAdmin ? (
            <>
              <AdminHeaderShortcuts />
              <AdminAlertBell open={notificationsOpen} onToggle={onToggleNotifications} />
              <Separator
                orientation="vertical"
                className="mx-0.5 hidden h-5 self-center @4xl/header:block"
              />
            </>
          ) : (
            <NotificationBell
              workspaceId={status.workspaceId}
              open={notificationsOpen}
              onToggle={onToggleNotifications}
            />
          )}
          {onToggleChat && (
            <HeaderAssistantButton
              status={status}
              chatOpen={chatOpen}
              onToggleChat={onToggleChat}
            />
          )}
          {status.hasWorkspace && (
            <Separator
              orientation="vertical"
              className="mx-0.5 hidden h-5 self-center @4xl/header:block"
            />
          )}
          <HeaderHelpButton meta={meta} onOpenHelp={() => setHelpOpen(true)} />
          <HeaderMobileMenu
            status={status}
            isSuperAdmin={isSuperAdmin}
            onOpenCommand={openCommandPalette}
            onOpenHelp={() => setHelpOpen(true)}
          />
        </div>
      </header>
      <HeaderHelpSheet open={helpOpen} onOpenChange={setHelpOpen} meta={meta} />
      <ScanResultDialog result={status.scanResult} onClose={status.clearScanResult} />
    </>
  )
}
