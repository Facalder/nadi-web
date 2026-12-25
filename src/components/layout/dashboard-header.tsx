'use client'

import Link from 'next/link'
import { Fragment, useState } from 'react'
import { useIsFetching, useIsMutating } from '@tanstack/react-query'
import {
  ArrowsClockwiseIcon,
  CheckCircleIcon,
  ClockCounterClockwiseIcon,
  DotsThreeIcon,
  QuestionIcon,
  WalletIcon
} from '@phosphor-icons/react'
import { AdaptiveLoadingBar } from '@/components/layout/adaptive-loading-bar'
import { getShiftLabel, HeaderTodayStatus } from '@/components/layout/dashboard-header-status'
import {
  resolveBreadcrumbTrail,
  resolvePageMeta,
  type PageMeta
} from '@/components/layout/dashboard-page-meta'
import type { HeaderStatus } from '@/components/layout/use-header-status'
import { Badge } from '@/components/ui/badge'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator
} from '@/components/ui/breadcrumb'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle
} from '@/components/ui/sheet'
import { SidebarTrigger, useSidebar } from '@/components/ui/sidebar'
import { NotificationBell } from '@/features/notifications'
import { formatBadgeCount, formatIdr } from '@/shared/format'
import { ROUTES } from '@/shared/routes'
import { cn } from 'cn'

function HeaderMobileMenu({
  status,
  onOpenHelp
}: {
  status: HeaderStatus
  onOpenHelp: () => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Aksi cepat lainnya"
            className="@4xl/header:hidden"
          />
        }
      >
        <DotsThreeIcon aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuGroup>
          {status.canScanAi && (
            <DropdownMenuItem disabled={status.scanPending} onClick={status.triggerScan}>
              <ArrowsClockwiseIcon aria-hidden="true" />
              <span>{status.scanPending ? 'Memeriksa…' : 'Cek Kondisi Toko'}</span>
            </DropdownMenuItem>
          )}
          {status.canReadAi && (
            <DropdownMenuItem render={<Link href={ROUTES.APPROVALS} />}>
              <CheckCircleIcon aria-hidden="true" />
              <span>
                Perlu Izin
                {status.pendingApprovalsCount > 0
                  ? ` (${formatBadgeCount(status.pendingApprovalsCount)})`
                  : ''}
              </span>
            </DropdownMenuItem>
          )}
          {status.canReadRevenue && (
            <DropdownMenuItem render={<Link href={status.revenueHref} />}>
              <WalletIcon aria-hidden="true" />
              <span>
                Omzet hari ini
                {status.revenueIdr === null ? '' : `: ${formatIdr(status.revenueIdr)}`}
              </span>
            </DropdownMenuItem>
          )}
          {status.canReadShift && (
            <DropdownMenuItem render={<Link href={ROUTES.SHIFTS} />}>
              <ClockCounterClockwiseIcon aria-hidden="true" />
              <span>
                {status.hasOpenShift === null
                  ? 'Riwayat Shift'
                  : getShiftLabel(status.hasOpenShift)}
              </span>
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onClick={onOpenHelp}>
            <QuestionIcon aria-hidden="true" />
            <span>Bantuan halaman ini</span>
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function HeaderHelpSheet({
  open,
  onOpenChange,
  meta
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  meta: PageMeta
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="sm:max-w-md">
        <SheetHeader className="border-b border-border">
          <SheetTitle>Panduan: {meta.title}</SheetTitle>
          <SheetDescription>{meta.subtitle}</SheetDescription>
        </SheetHeader>
        <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-5">
          <ul className="flex flex-col gap-3">
            {meta.helpTips.map((tip) => (
              <li
                key={tip}
                className="rounded-xl border border-border bg-card px-4 py-3 text-[15px] leading-relaxed text-foreground"
              >
                {tip}
              </li>
            ))}
          </ul>
        </div>
      </SheetContent>
    </Sheet>
  )
}

export function DashboardHeader({ pathname, status }: { pathname: string; status: HeaderStatus }) {
  const { isMobile, state } = useSidebar()
  const [helpOpen, setHelpOpen] = useState(false)
  const isFetching = useIsFetching({ predicate: (query) => query.state.status === 'pending' })
  const isMutating = useIsMutating()
  const isLoading = isFetching > 0 || isMutating > 0
  const meta = resolvePageMeta(pathname)
  const crumbs = resolveBreadcrumbTrail(pathname)
  const showTrigger = isMobile || state === 'collapsed'

  return (
    <>
      <header
        data-slot="app-header"
        className="@container/header sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border bg-background/85 px-4 backdrop-blur-md sm:px-6 lg:px-8"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          {showTrigger && <SidebarTrigger className="size-9 shrink-0" />}
          <Breadcrumb className="min-w-0">
            <BreadcrumbList className="flex-nowrap">
              {crumbs.map((crumb, idx) => (
                <Fragment key={crumb.label}>
                  {idx > 0 && <BreadcrumbSeparator className="hidden @5xl/header:block" />}
                  <BreadcrumbItem
                    className={cn(
                      'min-w-0',
                      idx < crumbs.length - 1 && 'hidden @5xl/header:inline-flex'
                    )}
                  >
                    {crumb.href ? (
                      <BreadcrumbLink render={<Link href={crumb.href} />} className="truncate">
                        {crumb.label}
                      </BreadcrumbLink>
                    ) : (
                      <BreadcrumbPage className="truncate font-medium">
                        {crumb.label}
                      </BreadcrumbPage>
                    )}
                  </BreadcrumbItem>
                </Fragment>
              ))}
            </BreadcrumbList>
          </Breadcrumb>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {status.canScanAi && (
            <Button
              type="button"
              variant="outline"
              disabled={status.scanPending}
              onClick={status.triggerScan}
              className="hidden @2xl/header:inline-flex"
            >
              <ArrowsClockwiseIcon
                className={cn(status.scanPending && 'animate-spin')}
                aria-hidden="true"
              />
              <span>{status.scanPending ? 'Memeriksa…' : 'Cek Kondisi Toko'}</span>
            </Button>
          )}
          {status.canReadAi && status.pendingApprovalsCount > 0 && (
            <Link
              href={ROUTES.APPROVALS}
              className={cn(
                buttonVariants({ variant: 'outline' }),
                'hidden border-primary/35 text-primary hover:border-primary/60 @4xl/header:inline-flex'
              )}
            >
              <CheckCircleIcon weight="duotone" aria-hidden="true" />
              <span>Perlu Izin</span>
              <Badge variant="default" className="type-numeric h-5 min-w-5 px-1.5">
                {formatBadgeCount(status.pendingApprovalsCount)}
              </Badge>
            </Link>
          )}
          <Button
            type="button"
            variant="ghost"
            onClick={() => setHelpOpen(true)}
            className="hidden text-muted-foreground hover:text-foreground @4xl/header:inline-flex"
          >
            <QuestionIcon aria-hidden="true" />
            <span>Bantuan</span>
          </Button>
          <HeaderTodayStatus status={status} />
          <NotificationBell enabled={status.hasWorkspace} />
          <HeaderMobileMenu status={status} onOpenHelp={() => setHelpOpen(true)} />
        </div>
        <AdaptiveLoadingBar active={isLoading} className="absolute right-0 -bottom-px left-0" />
      </header>
      <HeaderHelpSheet open={helpOpen} onOpenChange={setHelpOpen} meta={meta} />
    </>
  )
}
