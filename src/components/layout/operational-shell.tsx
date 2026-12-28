'use client'

import Link from 'next/link'
import { useState, type ReactNode } from 'react'
import {
  ArrowLeftIcon,
  ChatCircleDotsIcon,
  MagnifyingGlassIcon,
  WifiHighIcon,
  WifiSlashIcon
} from '@phosphor-icons/react'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import { OfflineBanner } from '@/components/layout/offline-banner'
import { OperationalAccountMenu } from '@/components/layout/operational-account-menu'
import { OperationalNav } from '@/components/layout/operational-nav'
import { useQuickActions } from '@/components/layout/quick-action-context'
import { QuickCommandPalette } from '@/components/layout/quick-command-palette'
import { WorkspaceAvatar } from '@/components/layout/workspace-avatar'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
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
    <Tooltip>
      <TooltipTrigger
        render={
          <Badge
            variant={isOnline ? 'outline' : 'destructive'}
            aria-label={isOnline ? 'Koneksi terhubung' : 'Koneksi terputus'}
            className={cn(
              'hidden h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-medium sm:inline-flex',
              isOnline ? 'w-9 px-0' : 'px-2.5'
            )}
          />
        }
      >
        {isOnline ? (
          <WifiHighIcon weight="duotone" aria-hidden="true" className="size-4 text-icon-primary" />
        ) : (
          <>
            <WifiSlashIcon weight="duotone" aria-hidden="true" className="size-4" />
            <span>Terputus</span>
          </>
        )}
      </TooltipTrigger>
      <TooltipContent>{isOnline ? 'Koneksi terhubung' : 'Koneksi terputus'}</TooltipContent>
    </Tooltip>
  )
}

function OperationalHeaderActions({
  me,
  hasWorkspace,
  isOnline,
  onOpenCommand,
  onOpenChat
}: {
  me: AuthMeDto | undefined
  hasWorkspace: boolean
  isOnline: boolean
  onOpenCommand: () => void
  onOpenChat: () => void
}) {
  const workspace = me?.activeWorkspace ?? null
  return (
    <div className="flex shrink-0 items-center gap-1 sm:gap-2">
      {hasWorkspace && (
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Cari dan aksi cepat (Ctrl+K)"
                onClick={onOpenCommand}
              />
            }
          >
            <MagnifyingGlassIcon weight="duotone" aria-hidden="true" />
          </TooltipTrigger>
          <TooltipContent>Cari & Aksi Cepat (Ctrl+K)</TooltipContent>
        </Tooltip>
      )}
      {hasWorkspace && (
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Buka asisten toko"
                onClick={onOpenChat}
              />
            }
          >
            <ChatCircleDotsIcon weight="duotone" aria-hidden="true" />
          </TooltipTrigger>
          <TooltipContent>Asisten Toko</TooltipContent>
        </Tooltip>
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
  )
}

export function OperationalShell({
  me,
  subpath,
  roleSlug,
  children
}: {
  me: AuthMeDto | undefined
  subpath: string
  roleSlug: string | null
  children: ReactNode
}) {
  const routes = useDashboardRoutes()
  const { openCommandPalette } = useQuickActions()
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
            <Tooltip>
              <TooltipTrigger
                render={
                  <Link
                    href={routes.DASHBOARD}
                    aria-label="Kembali ke beranda toko"
                    className={cn(buttonVariants({ variant: 'outline', size: 'icon' }))}
                  />
                }
              >
                <ArrowLeftIcon weight="duotone" aria-hidden="true" />
              </TooltipTrigger>
              <TooltipContent>Kembali ke Beranda</TooltipContent>
            </Tooltip>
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

        <OperationalHeaderActions
          me={me}
          hasWorkspace={Boolean(workspace)}
          isOnline={isOnline}
          onOpenCommand={openCommandPalette}
          onOpenChat={() => setChatOpen(true)}
        />
      </header>
      <OfflineBanner />
      <KitchenOrderAlertBanner
        workspaceId={workspace?.workspaceId}
        permissions={permissions}
        isOnKitchenPage={isKitchen}
      />
      <main className="min-h-0 min-w-0 flex-1 overflow-hidden">{children}</main>
      {workspace && (
        <>
          <ChatSheet
            key={workspace.workspaceId}
            open={chatOpen}
            onOpenChange={setChatOpen}
            userName={me?.user.name ?? 'Staf'}
            permissions={permissions}
          />
          <QuickCommandPalette
            workspaceId={workspace.workspaceId}
            roleSlug={roleSlug}
            permissions={permissions}
            isSuperAdmin={me?.user.role === 'super_admin'}
            onToggleChat={() => setChatOpen((prev) => !prev)}
          />
        </>
      )}
    </div>
  )
}
