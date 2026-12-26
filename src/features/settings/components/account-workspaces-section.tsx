'use client'

import { useState } from 'react'
import { PlusIcon } from '@phosphor-icons/react'
import { CreateWorkspaceDialog } from '@/components/layout/create-workspace-dialog'
import { DataEmptyState, DataLoadingState } from '@/components/layout/state-views'
import { useSelectWorkspace } from '@/components/layout/use-select-workspace'
import { WorkspaceAvatar } from '@/components/layout/workspace-avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { useAuthMeQuery } from '@/features/auth'
import { formatBusinessType } from '@/shared/format'
import { DeletedWorkspacesCard } from './deleted-workspaces-card'
import { SettingsRow } from './settings-row'

export function AccountWorkspacesSection() {
  const me = useAuthMeQuery(true).data
  const activeId = me?.activeWorkspace?.workspaceId
  const { selectWorkspace, isSwitching } = useSelectWorkspace(activeId)
  const [createOpen, setCreateOpen] = useState(false)

  if (!me) return <DataLoadingState rows={3} />

  return (
    <SettingsRow
      title="Daftar Toko"
      description="Semua toko yang bisa kamu buka. Memilih toko lain mengganti toko aktif di seluruh halaman."
      actions={
        me.user.emailVerified && (
          <Button type="button" variant="outline" onClick={() => setCreateOpen(true)}>
            <PlusIcon aria-hidden="true" />
            <span>Tambah Toko</span>
          </Button>
        )
      }
    >
      {me.workspaces.length === 0 ? (
        <DataEmptyState
          title="Belum ada toko"
          description="Toko yang kamu buat atau yang menambahkanmu sebagai karyawan akan tampil di sini."
          action={
            me.user.emailVerified ? (
              <Button type="button" onClick={() => setCreateOpen(true)}>
                <PlusIcon aria-hidden="true" />
                <span>Tambah Toko</span>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Card>
          <CardContent>
            <ul className="flex flex-col divide-y divide-border">
              {me.workspaces.map((workspace) => {
                const active = workspace.workspaceId === activeId
                return (
                  <li
                    key={workspace.workspaceId}
                    className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <WorkspaceAvatar
                        name={workspace.name}
                        logoUrl={workspace.logoUrl}
                        size="md"
                      />
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <span className="text-sm font-medium break-words text-foreground">
                          {workspace.name}
                        </span>
                        <span className="text-sm text-muted-foreground">
                          {formatBusinessType(workspace.businessType, workspace.businessTypeLabel)}{' '}
                          · {workspace.roleName}
                        </span>
                      </div>
                    </div>
                    {active ? (
                      <Badge>Sedang dibuka</Badge>
                    ) : workspace.status === 'suspended' ? (
                      <Badge variant="destructive">Dinonaktifkan</Badge>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        disabled={isSwitching}
                        aria-label={`Buka ${workspace.name}`}
                        onClick={() => void selectWorkspace(workspace)}
                      >
                        Buka Toko
                      </Button>
                    )}
                  </li>
                )
              })}
            </ul>
          </CardContent>
        </Card>
      )}
      <DeletedWorkspacesCard />
      <CreateWorkspaceDialog open={createOpen} onOpenChange={setCreateOpen} />
    </SettingsRow>
  )
}
