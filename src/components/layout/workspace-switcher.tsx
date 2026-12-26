'use client'

import { useState } from 'react'
import { CaretUpDownIcon, CheckIcon, PlusIcon } from '@phosphor-icons/react'
import { CreateWorkspaceDialog } from '@/components/layout/create-workspace-dialog'
import { useSelectWorkspace } from '@/components/layout/use-select-workspace'
import { WorkspaceAvatar } from '@/components/layout/workspace-avatar'
import { Badge } from '@/components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { SidebarHeader, SidebarTrigger } from '@/components/ui/sidebar'
import type { WorkspaceAccessContextDto, WorkspaceSummaryDto } from '@/features/auth'
import { formatBusinessType } from '@/shared/format'

export function WorkspaceSwitcher({
  activeWorkspace,
  workspaces,
  canCreateWorkspace = true
}: {
  activeWorkspace: WorkspaceAccessContextDto | null
  workspaces: readonly WorkspaceSummaryDto[]
  canCreateWorkspace?: boolean
}) {
  const { selectWorkspace, isSwitching } = useSelectWorkspace(activeWorkspace?.workspaceId)
  const [createOpen, setCreateOpen] = useState(false)

  return (
    <SidebarHeader className="h-14 flex-row items-center gap-1 border-b border-sidebar-border px-2.5 py-0 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-1.5">
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label="Ganti toko aktif"
          disabled={isSwitching}
          className="flex min-h-9 min-w-0 flex-1 items-center gap-2 rounded-lg px-1.5 text-left transition-colors duration-150 ease-[var(--ease-spring)] hover:bg-sidebar-accent active:scale-[0.98] active:duration-75 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none group-data-[collapsible=icon]:size-9 group-data-[collapsible=icon]:flex-none group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
        >
          <WorkspaceAvatar
            name={activeWorkspace?.workspaceName ?? 'Toko'}
            logoUrl={activeWorkspace?.workspaceLogoUrl}
          />
          <span
            title={activeWorkspace?.workspaceName ?? 'Pilih toko'}
            className="min-w-0 flex-1 truncate text-sm font-semibold text-sidebar-foreground group-data-[collapsible=icon]:hidden"
          >
            {activeWorkspace?.workspaceName ?? 'Pilih toko'}
          </span>
          <CaretUpDownIcon
            className="size-4 shrink-0 text-muted-foreground group-data-[collapsible=icon]:hidden"
            aria-hidden="true"
          />
        </DropdownMenuTrigger>
        <DropdownMenuContent side="bottom" align="start" sideOffset={8} className="w-72">
          <DropdownMenuGroup>
            <DropdownMenuLabel>Toko milikmu</DropdownMenuLabel>
            {workspaces.map((ws) => {
              const isActive = ws.workspaceId === activeWorkspace?.workspaceId
              return (
                <DropdownMenuItem
                  key={ws.workspaceId}
                  onClick={() => void selectWorkspace(ws)}
                  className="min-h-12 items-center justify-between gap-2.5 py-2"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <WorkspaceAvatar name={ws.name} logoUrl={ws.logoUrl} size="md" />
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <span className="truncate font-medium text-foreground">{ws.name}</span>
                      <span className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                        <span>
                          {formatBusinessType(ws.businessType, ws.businessTypeLabel)} ·{' '}
                          {ws.roleName}
                        </span>
                        {ws.status === 'suspended' && (
                          <Badge variant="destructive" className="h-4.5 px-1.5 text-[11px]">
                            Nonaktif
                          </Badge>
                        )}
                      </span>
                    </div>
                  </div>
                  {isActive && (
                    <CheckIcon
                      weight="bold"
                      className="size-4 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                  )}
                </DropdownMenuItem>
              )
            })}
          </DropdownMenuGroup>
          {canCreateWorkspace && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuItem
                  onClick={() => setCreateOpen(true)}
                  className="font-medium text-primary focus:text-primary"
                >
                  <PlusIcon className="size-4" aria-hidden="true" />
                  <span>Tambah toko baru</span>
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <SidebarTrigger className="size-9 shrink-0 group-data-[collapsible=icon]:hidden" />
      {canCreateWorkspace && (
        <CreateWorkspaceDialog open={createOpen} onOpenChange={setCreateOpen} />
      )}
    </SidebarHeader>
  )
}
