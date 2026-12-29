'use client'

import { useState } from 'react'
import { PencilSimpleIcon, TrashIcon } from '@phosphor-icons/react'
import { PageHeaderButton } from '@/components/layout/page-header'
import { getPublicEnv } from '@/shared/env'
import {
  AccessDeniedState,
  ConfirmActionDialog,
  DataEmptyState,
  DataErrorState,
  DataLoadingState
} from '@/components/layout/state-views'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle
} from '@/components/ui/card'
import { useAuthMeQuery } from '@/features/auth'
import { formatIdr } from '@/shared/format'
import { hasPermission, isSubsetPermissions, type Permission } from '@/shared/permissions'
import { buildDashboardPath } from '@/shared/routes'
import { useRolesQuery, useTeamMutations } from '../hooks/use-team'
import type { RoleItem } from '../types'
import { RoleFormSheet } from './role-form-sheet'

function RolesGrid({
  items,
  canManage,
  isOwner,
  activeRoleId,
  actorPermissions,
  onEdit,
  onDelete
}: {
  items: readonly RoleItem[]
  canManage: boolean
  isOwner: boolean
  activeRoleId: string | undefined
  actorPermissions: readonly Permission[]
  onEdit: (r: RoleItem) => void
  onDelete: (r: RoleItem) => void
}) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {items.map((role) => {
        const canEditThisRole =
          canManage &&
          role.systemKey !== 'owner' &&
          (isOwner ||
            (role.id !== activeRoleId && isSubsetPermissions(role.permissions, actorPermissions)))
        return (
          <Card key={role.id}>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-lg">{role.name}</CardTitle>
                <Badge variant={role.isSystem ? 'secondary' : 'outline'}>
                  {role.isSystem ? 'Bawaan' : 'Kustom'}
                </Badge>
              </div>
              <CardDescription className="text-sm">
                {role.description ?? 'Jabatan operasional toko'}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-1 text-sm text-muted-foreground">
              <p className="truncate font-mono text-xs text-muted-foreground">
                URL: {buildDashboardPath(role.slug)}
              </p>
              <p>
                Dipakai oleh {role.memberCount} karyawan · {role.permissions.length} izin aktif
              </p>
              <p className="type-numeric">
                Batas Belanja Stok:{' '}
                {role.systemKey === 'owner'
                  ? 'Plafon pemilik toko'
                  : role.maxPoAmountIdr !== null
                    ? formatIdr(role.maxPoAmountIdr)
                    : 'Ikuti aturan toko'}
              </p>
              <p className="type-numeric">
                Batas Diskon:{' '}
                {role.systemKey === 'owner'
                  ? 'Plafon pemilik toko'
                  : role.maxDiscountPercent !== null
                    ? `${role.maxDiscountPercent}%`
                    : 'Ikuti aturan toko'}
              </p>
            </CardContent>
            {canEditThisRole && (
              <CardFooter className="flex-wrap justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => onEdit(role)}>
                  <PencilSimpleIcon weight="duotone" data-icon="inline-start" aria-hidden="true" />
                  <span>Ubah Izin</span>
                </Button>
                {!role.isSystem && role.memberCount === 0 && (
                  <Button type="button" variant="ghost" onClick={() => onDelete(role)}>
                    <TrashIcon weight="duotone" data-icon="inline-start" aria-hidden="true" />
                    <span>Hapus</span>
                  </Button>
                )}
              </CardFooter>
            )}
          </Card>
        )
      })}
    </div>
  )
}

export function RolesView() {
  const meQuery = useAuthMeQuery(true)
  const activeWs = meQuery.data?.activeWorkspace
  const permissions = activeWs?.effectivePermissions ?? []
  const isOwner = activeWs?.systemKey === 'owner'
  const canRead = hasPermission(permissions, 'roles:read')
  const canManage = hasPermission(permissions, 'roles:manage')
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<RoleItem | null>(null)
  const [deleting, setDeleting] = useState<RoleItem | null>(null)
  const query = useRolesQuery(canRead)
  const mutations = useTeamMutations()
  const items = query.data ?? []

  if (meQuery.isPending) return <DataLoadingState rows={3} />
  if (!canRead) return <AccessDeniedState />

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-base font-semibold">Jabatan & Izin</h2>
          <p className="text-sm text-muted-foreground">
            Atur akses dan batas nominal untuk tiap jabatan di tokomu.
          </p>
        </div>
        {canManage && (
          <PageHeaderButton
            onClick={() => {
              setEditing(null)
              setOpen(true)
            }}
          >
            Buat Jabatan
          </PageHeaderButton>
        )}
      </div>
      {query.isPending ? (
        <DataLoadingState />
      ) : query.isError ? (
        <DataErrorState onRetry={() => void query.refetch()} />
      ) : items.length === 0 ? (
        <DataEmptyState
          title="Belum ada jabatan"
          description="Buat jabatan kustom jika perlu pembagian tugas khusus."
          action={
            canManage ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setEditing(null)
                  setOpen(true)
                }}
              >
                Buat Jabatan
              </Button>
            ) : undefined
          }
        />
      ) : (
        <RolesGrid
          items={items}
          canManage={canManage}
          isOwner={isOwner}
          activeRoleId={activeWs?.roleId}
          actorPermissions={permissions}
          onEdit={(r) => {
            setEditing(r)
            setOpen(true)
          }}
          onDelete={setDeleting}
        />
      )}
      <RoleFormSheet
        open={open}
        onOpenChange={setOpen}
        editing={editing}
        pending={mutations.saveRole.isPending}
        actorPermissions={permissions}
        actorIsOwner={isOwner}
        onSave={async (payload) => {
          await mutations.saveRole.mutateAsync({ id: editing?.id, payload })
        }}
      />
      <ConfirmActionDialog
        open={Boolean(deleting)}
        onOpenChange={(n) => {
          if (!n) setDeleting(null)
        }}
        title="Pindahkan jabatan ke Sampah?"
        description={`Jabatan ini bisa dikembalikan dalam ${getPublicEnv().NEXT_PUBLIC_TRASH_RETENTION_DAYS} hari.`}
        confirmLabel="Pindahkan ke Sampah"
        destructive
        pending={mutations.removeRole.isPending}
        onConfirm={() => {
          if (!deleting) return
          mutations.removeRole.mutate(deleting.id, { onSuccess: () => setDeleting(null) })
        }}
      />
    </div>
  )
}
