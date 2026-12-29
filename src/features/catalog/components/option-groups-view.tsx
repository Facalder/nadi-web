'use client'

import { Button } from '@/components/ui/button'
import { getPublicEnv } from '@/shared/env'
import { Item } from '@/components/ui/item'
import { useState } from 'react'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import { PageHeader, PageHeaderButton, PageHeaderLink } from '@/components/layout/page-header'
import {
  ConfirmActionDialog,
  DataEmptyState,
  DataErrorState,
  DataLoadingState
} from '@/components/layout/state-views'
import { TableRowActions } from '@/components/ui/table-row-actions'
import { useAuthMeQuery } from '@/features/auth'
import { formatIdr } from '@/shared/format'
import { hasPermission } from '@/shared/permissions'
import { useOptionGroupMutations, useOptionGroupsQuery } from '../hooks/use-option-groups'
import type { MenuOptionGroup } from '../types'
import { OptionGroupFormSheet } from './option-group-form-sheet'

function describeSelection({ minSelect, maxSelect }: MenuOptionGroup): string {
  if (minSelect === maxSelect) return `Wajib pilih ${minSelect}`
  if (minSelect === 0) return `Opsional, maksimal ${maxSelect}`
  return `Pilih ${minSelect} sampai ${maxSelect}`
}

function OptionGroupRow({
  item,
  canManage,
  onEdit,
  onDelete
}: {
  item: MenuOptionGroup
  canManage: boolean
  onEdit: () => void
  onDelete: () => void
}) {
  return (
    <li className="flex items-start gap-3 border-b border-border px-4 py-3 last:border-b-0">
      <div className="min-w-0 flex-1">
        <p className="font-medium break-words text-foreground">{item.name}</p>
        <p className="text-sm text-muted-foreground">
          {describeSelection(item)} · dipakai {item.productCount} menu
        </p>
        <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {item.options.map((option) => (
            <li key={option.id} className={option.isActive ? '' : 'text-muted-foreground'}>
              {option.name}
              {option.priceDeltaIdr > 0 && ` +${formatIdr(option.priceDeltaIdr)}`}
              {!option.isActive && ' (tidak tersedia)'}
            </li>
          ))}
        </ul>
      </div>
      {canManage && <TableRowActions rowLabel={item.name} onEdit={onEdit} onDelete={onDelete} />}
    </li>
  )
}

export function OptionGroupsView() {
  const meQuery = useAuthMeQuery(true)
  const routes = useDashboardRoutes()
  const canManage = hasPermission(
    meQuery.data?.activeWorkspace?.effectivePermissions ?? [],
    'products:manage'
  )
  const query = useOptionGroupsQuery()
  const { remove } = useOptionGroupMutations()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<MenuOptionGroup | null>(null)
  const [deleting, setDeleting] = useState<MenuOptionGroup | null>(null)

  function openForm(item: MenuOptionGroup | null) {
    setEditing(item)
    setFormOpen(true)
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Pilihan Menu"
        description="Varian dan topping yang ditanyakan kasir saat menu dipilih."
        actions={
          <>
            {canManage && (
              <PageHeaderButton onClick={() => openForm(null)}>Tambah Pilihan</PageHeaderButton>
            )}
            <PageHeaderLink href={routes.PRODUCTS} variant="outline">
              Menu &amp; Stok
            </PageHeaderLink>
          </>
        }
      />
      {query.isPending ? (
        <DataLoadingState />
      ) : query.isError ? (
        <DataErrorState onRetry={() => void query.refetch()} />
      ) : query.data.length === 0 ? (
        <DataEmptyState
          title="Belum ada pilihan menu"
          description="Buat grup seperti Ukuran atau Topping, lalu pasang ke menu lewat formulir di Menu & Stok."
          action={
            canManage ? (
              <Button type="button" variant="outline" onClick={() => openForm(null)}>
                Tambah Pilihan
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Item variant="outline" render={<ul />} className="block gap-0 overflow-hidden p-0">
          {query.data.map((item) => (
            <OptionGroupRow
              key={item.id}
              item={item}
              canManage={canManage}
              onEdit={() => openForm(item)}
              onDelete={() => setDeleting(item)}
            />
          ))}
        </Item>
      )}
      <OptionGroupFormSheet open={formOpen} onOpenChange={setFormOpen} editing={editing} />
      <ConfirmActionDialog
        open={Boolean(deleting)}
        onOpenChange={(next) => {
          if (!next) setDeleting(null)
        }}
        title="Hapus pilihan menu?"
        description={
          deleting
            ? `${deleting.name} tidak lagi ditanyakan untuk ${deleting.productCount} menu. Bisa dikembalikan selama ${getPublicEnv().NEXT_PUBLIC_TRASH_RETENTION_DAYS} hari.`
            : ''
        }
        confirmLabel="Hapus Pilihan"
        destructive
        pending={remove.isPending}
        onConfirm={() => {
          if (!deleting) return
          remove.mutate(deleting.id, { onSuccess: () => setDeleting(null) })
        }}
      />
    </div>
  )
}
