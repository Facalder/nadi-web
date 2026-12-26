'use client'

import Link from 'next/link'
import { useState, type ReactNode } from 'react'
import {
  ArrowLeftIcon,
  ChatCircleDotsIcon,
  WifiHighIcon,
  WifiSlashIcon
} from '@phosphor-icons/react'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import { OfflineBanner } from '@/components/layout/offline-banner'
import { OperationalAccountMenu } from '@/components/layout/operational-account-menu'
import { OperationalNav } from '@/components/layout/operational-nav'
import { WorkspaceAvatar } from '@/components/layout/workspace-avatar'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import type { AuthMeDto } from '@/features/auth'
import { ChatSheet } from '@/features/chat'
import { KitchenOrderAlertBanner } from '@/features/kitchen'
import { NotificationBell } from '@/features/notifications'
import { useOnlineStatus } from '@/hooks/use-online-status'
import { hasPermission } from '@/shared/permissions'
import { DASHBOARD_SUBPATHS, hasBackofficeAccess } from '@/shared/routes'
import { cn } from 'cn'

function OperationalOnlineBadge({ isOnline }: { isOnline: boolean }) {
  return (
    <Badge
      variant={isOnline ? 'outline' : 'destructive'}
      className="hidden h-9 gap-1.5 rounded-lg px-3 text-xs font-medium sm:inline-flex"
    >
      {isOnline ? (
        <WifiHighIcon weight="duotone" aria-hidden="true" className="size-4 text-primary" />
      ) : (
        <WifiSlashIcon weight="duotone" aria-hidden="true" className="size-4" />
      )}
      <span>{isOnline ? 'Terhubung' : 'Offline'}</span>
    </Badge>
  )
}

export function OperationalShell({
  me,
  subpath,
  children
}: {
  me: AuthMeDto | undefined
  subpath: string
  children: ReactNode
}) {
  const routes = useDashboardRoutes()
  const isOnline = useOnlineStatus()
  const [chatOpen, setChatOpen] = useState(false)
  const workspace = me?.activeWorkspace ?? null
  const permissions = workspace?.effectivePermissions ?? []
  const canBackoffice = hasBackofficeAccess(permissions)
  const canPos =
    hasPermission(permissions, 'pos:transact') || hasPermission(permissions, 'pos:shift')
  const canKitchen = hasPermission(permissions, 'pos:kitchen')
  const isPos = subpath === DASHBOARD_SUBPATHS.POS
  const isKitchen = subpath === DASHBOARD_SUBPATHS.KITCHEN

  return (
    <div className="flex h-dvh min-h-0 flex-col overflow-hidden bg-background">
      <header
        data-slot="app-header"
        className="flex h-14 shrink-0 items-center justify-between gap-1.5 border-b border-border bg-background/85 px-2 backdrop-blur-md sm:gap-2 sm:px-4"
      >
        <div className="flex min-w-0 shrink-0 items-center gap-2 md:shrink">
          {canBackoffice && (
            <Link
              href={routes.DASHBOARD}
              aria-label="Kembali ke dashboard toko"
              className={cn(
                buttonVariants({ variant: 'outline' }),
                'size-9 gap-1.5 p-0 lg:w-auto lg:px-3'
              )}
            >
              <ArrowLeftIcon weight="duotone" aria-hidden="true" />
              <span className="hidden lg:inline">Dashboard</span>
            </Link>
          )}
          <div
            className={cn('min-w-0 items-center gap-2', canBackoffice ? 'hidden md:flex' : 'flex')}
          >
            <WorkspaceAvatar
              name={workspace?.workspaceName ?? 'Terminal Operasional'}
              logoUrl={workspace?.workspaceLogoUrl}
            />
            <div className="hidden min-w-0 flex-col leading-tight md:flex">
              <span className="truncate text-sm font-semibold text-foreground">
                {workspace?.workspaceName ?? 'Terminal Operasional'}
              </span>
              {workspace?.roleName && (
                <span className="truncate text-xs text-muted-foreground">{workspace.roleName}</span>
              )}
            </div>
          </div>
        </div>

        <OperationalNav
          canPos={canPos}
          canKitchen={canKitchen}
          isPos={isPos}
          isKitchen={isKitchen}
          posHref={routes.POS}
          kitchenHref={routes.KITCHEN}
        />

        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          {workspace && (
            <Button
              type="button"
              variant="outline"
              aria-label="Buka asisten toko"
              onClick={() => setChatOpen(true)}
              className="size-9 gap-1.5 p-0 sm:w-auto sm:px-3"
            >
              <ChatCircleDotsIcon weight="duotone" aria-hidden="true" />
              <span className="hidden sm:inline">Asisten</span>
            </Button>
          )}
          <NotificationBell workspaceId={workspace?.workspaceId} />
          <OperationalOnlineBadge isOnline={isOnline} />
          {me && (
            <OperationalAccountMenu
              userName={me.user.name}
              userEmail={me.user.email}
              roleName={workspace?.roleName ?? null}
            />
          )}
        </div>
      </header>
      <OfflineBanner />
      <KitchenOrderAlertBanner
        workspaceId={workspace?.workspaceId}
        permissions={permissions}
        isOnKitchenPage={isKitchen}
      />
      <main className="min-h-0 min-w-0 flex-1 overflow-hidden">{children}</main>
      {workspace && (
        <ChatSheet
          key={workspace.workspaceId}
          open={chatOpen}
          onOpenChange={setChatOpen}
          userName={me?.user.name ?? 'Staf'}
          permissions={permissions}
        />
      )}
    </div>
  )
}
