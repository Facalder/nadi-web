'use client'

import Link from 'next/link'
import { Fragment, useState } from 'react'
import { useIsFetching, useIsMutating } from '@tanstack/react-query'
import {
  ArrowsClockwiseIcon,
  CheckCircleIcon,
  ClockCounterClockwiseIcon,
  DotsThreeIcon,
  MagnifyingGlassIcon,
  QuestionIcon,
  WalletIcon
} from '@phosphor-icons/react'
import { AdaptiveLoadingBar } from '@/components/layout/adaptive-loading-bar'
import {
  getShiftLabel,
  HeaderAssistantButton,
  HeaderHelpSheet,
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
import { Kbd } from '@/components/ui/kbd'
import { Spinner } from '@/components/ui/spinner'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { SidebarTrigger, useSidebar } from '@/components/ui/sidebar'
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
  onOpenCommand,
  onOpenHelp
}: {
  status: HeaderStatus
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
            className="@6xl/header:hidden"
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
                  : getShiftLabel(status.hasOpenShift)}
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
    <div className="flex min-w-32 flex-1 items-center gap-2 sm:min-w-44 sm:gap-2.5">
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
                    isLast ? 'min-w-20 flex-1' : 'hidden max-w-36 shrink @6xl/header:inline-flex'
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
  chatOpen = false,
  onToggleChat
}: {
  pathname: string
  status: HeaderStatus
  chatOpen?: boolean
  onToggleChat?: () => void
}) {
  const { isMobile, state } = useSidebar()
  const roleSlug = useDashboardRoleSlug()
  const { openCommandPalette } = useQuickActions()
  const [helpOpen, setHelpOpen] = useState(false)
  const isFetching = useIsFetching({ predicate: (query) => query.state.status === 'pending' })
  const isMutating = useIsMutating()
  const isLoading = isFetching > 0 || isMutating > 0
  const meta = resolvePageMeta(pathname)
  const crumbs = resolveBreadcrumbTrail(pathname, roleSlug)
  const showTrigger = isMobile || state === 'collapsed'

  return (
    <>
      <header
        data-slot="app-header"
        className="@container/header sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border bg-background/85 px-4 inset-shadow-ui-surface backdrop-blur-md sm:px-6 lg:px-8"
      >
        <HeaderBreadcrumb crumbs={crumbs} showTrigger={showTrigger} />

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {status.hasWorkspace && (
            <Button
              type="button"
              variant="outline"
              aria-label="Cari dan aksi cepat (Ctrl+K)"
              onClick={openCommandPalette}
              className="size-9 gap-2 p-0 @2xl/header:w-auto @2xl/header:px-3"
            >
              <MagnifyingGlassIcon weight="duotone" aria-hidden="true" />
              <span className="hidden text-muted-foreground @2xl/header:inline">Aksi cepat</span>
              <Kbd className="hidden @5xl/header:inline-flex">Ctrl+K</Kbd>
            </Button>
          )}
          {status.canScanAi && (
            <Button
              type="button"
              variant="outline"
              aria-label={status.scanPending ? 'Memeriksa kondisi toko' : 'Cek Kondisi Toko'}
              disabled={status.scanPending}
              onClick={status.triggerScan}
              className="hidden size-9 p-0 @3xl/header:inline-flex @5xl/header:w-auto @5xl/header:px-3"
            >
              {status.scanPending ? (
                <Spinner aria-hidden="true" />
              ) : (
                <ArrowsClockwiseIcon weight="duotone" aria-hidden="true" />
              )}
              <span className="hidden @5xl/header:inline">
                {status.scanPending ? 'Memeriksa…' : 'Cek Kondisi Toko'}
              </span>
            </Button>
          )}
          {status.canReadAi && status.pendingApprovalsCount > 0 && (
            <HeaderApprovalsPeek count={status.pendingApprovalsCount} />
          )}
          <Button
            type="button"
            variant="outline"
            aria-label="Bantuan halaman ini"
            onClick={() => setHelpOpen(true)}
            className="hidden size-9 p-0 @3xl/header:inline-flex @6xl/header:w-auto @6xl/header:px-3"
          >
            <QuestionIcon weight="duotone" aria-hidden="true" />
            <span className="hidden @6xl/header:inline">Bantuan</span>
          </Button>
          <HeaderTodayStatus status={status} />
          {onToggleChat && (
            <HeaderAssistantButton chatOpen={chatOpen} onToggleChat={onToggleChat} />
          )}
          <NotificationBell workspaceId={status.workspaceId} />
          <HeaderMobileMenu
            status={status}
            onOpenCommand={openCommandPalette}
            onOpenHelp={() => setHelpOpen(true)}
          />
        </div>
        <AdaptiveLoadingBar active={isLoading} className="absolute right-0 -bottom-px left-0" />
      </header>
      <HeaderHelpSheet open={helpOpen} onOpenChange={setHelpOpen} meta={meta} />
      <ScanResultDialog result={status.scanResult} onClose={status.clearScanResult} />
    </>
  )
}
