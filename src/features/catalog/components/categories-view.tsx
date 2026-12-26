'use client'

import { Item } from '@/components/ui/item'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowDownIcon, ArrowUpIcon } from '@phosphor-icons/react'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import { PageHeader, PageHeaderButton, PageHeaderLink } from '@/components/layout/page-header'
import {
  ConfirmActionDialog,
  DataEmptyState,
  DataErrorState,
  DataLoadingState
} from '@/components/layout/state-views'
import { Button } from '@/components/ui/button'
import { TableRowActions } from '@/components/ui/table-row-actions'
import { useAuthMeQuery } from '@/features/auth'
import { DEFAULT_PRODUCT_CATEGORY } from '@/shared/constants'
import { hasPermission } from '@/shared/permissions'
import { useCategoriesQuery, useCategoryMutations } from '../hooks/use-categories'
import type { ProductCategory } from '../types'
import { CategoryFormSheet } from './category-form-sheet'

function MoveButton({
  direction,
  name,
  disabled,
  onMove
}: {
  direction: 'up' | 'down'
  name: string
  disabled: boolean
  onMove: () => void
}) {
  const Icon = direction === 'up' ? ArrowUpIcon : ArrowDownIcon
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={`${direction === 'up' ? 'Naikkan' : 'Turunkan'} ${name}`}
      aria-disabled={disabled}
      onClick={() => {
        if (!disabled) onMove()
      }}
      className="aria-disabled:opacity-35"
    >
      <Icon aria-hidden="true" />
    </Button>
  )
}

function CategoryRow({
  item,
  isFirst,
  isLast,
  canManage,
  onMove,
  onEdit,
  onDelete
}: {
  item: ProductCategory
  isFirst: boolean
  isLast: boolean
  canManage: boolean
  onMove: (offset: -1 | 1) => void
  onEdit: () => void
  onDelete: () => void
}) {
  const router = useRouter()
  const routes = useDashboardRoutes()
  const isDefault = item.name === DEFAULT_PRODUCT_CATEGORY
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border px-4 py-2.5 last:border-b-0">
      <div className="min-w-40 flex-1">
        <p className="font-medium break-words text-foreground">{item.name}</p>
        <p className="text-sm text-muted-foreground">
          {item.productCount} menu
          {isDefault && ' · kategori bawaan, tidak bisa diubah atau dihapus'}
        </p>
      </div>
      <div className="flex items-center gap-0.5">
        {canManage && (
          <>
            <MoveButton
              direction="up"
              name={item.name}
              disabled={isFirst}
              onMove={() => onMove(-1)}
            />
            <MoveButton
              direction="down"
              name={item.name}
              disabled={isLast}
              onMove={() => onMove(1)}
            />
          </>
        )}
        <TableRowActions
          rowLabel={item.name}
          onEdit={canManage && !isDefault ? onEdit : undefined}
          onDelete={canManage && !isDefault ? onDelete : undefined}
          moreActions={[
            {
              label: 'Lihat menu',
              onSelect: () =>
                router.push(`${routes.PRODUCTS}?category=${encodeURIComponent(item.name)}`)
            }
          ]}
        />
      </div>
    </li>
  )
}

function buildDeleteDescription(item: ProductCategory | null): string {
  if (!item) return ''
  const moved =
    item.productCount > 0
      ? `${item.productCount} menu di dalamnya pindah ke ${DEFAULT_PRODUCT_CATEGORY}. `
      : ''
  return `${moved}Kategori ${item.name} dapat dikembalikan selama 30 hari, tetapi menunya tidak ikut pindah kembali.`
}

export function CategoriesView() {
  const meQuery = useAuthMeQuery(true)
  const routes = useDashboardRoutes()
  const canManage = hasPermission(
    meQuery.data?.activeWorkspace?.effectivePermissions ?? [],
    'products:manage'
  )
  const query = useCategoriesQuery()
  const { reorder, remove } = useCategoryMutations()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<ProductCategory | null>(null)
  const [deleting, setDeleting] = useState<ProductCategory | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const items = query.data ?? []

  function openForm(item: ProductCategory | null) {
    setEditing(item)
    setFormOpen(true)
  }

  function move(index: number, offset: -1 | 1) {
    const ordered = [...items]
    const [moved] = ordered.splice(index, 1)
    if (!moved) return
    ordered.splice(index + offset, 0, moved)
    reorder.mutate(ordered)
    setAnnouncement(`${moved.name} sekarang di urutan ${index + offset + 1} dari ${items.length}.`)
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Kategori"
        description="Urutan di sini sama dengan urutan tab di kasir."
        actions={
          <>
            {canManage && (
              <PageHeaderButton onClick={() => openForm(null)}>Tambah Kategori</PageHeaderButton>
            )}
            <PageHeaderLink href={routes.PRODUCTS} variant="outline">
              Menu &amp; Stok
            </PageHeaderLink>
          </>
        }
      />
      <p role="status" className="sr-only">
        {announcement}
      </p>
      {query.isPending ? (
        <DataLoadingState />
      ) : query.isError ? (
        <DataErrorState onRetry={() => void query.refetch()} />
      ) : items.length === 0 ? (
        <DataEmptyState
          title="Belum ada kategori"
          description="Kelompokkan menu, misalnya Kopi, Makanan, dan Camilan."
          action={
            canManage ? (
              <Button type="button" variant="outline" onClick={() => openForm(null)}>
                Tambah Kategori
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Item variant="outline" render={<ol />} className="block gap-0 overflow-hidden p-0">
          {items.map((item, index) => (
            <CategoryRow
              key={item.id}
              item={item}
              isFirst={index === 0}
              isLast={index === items.length - 1}
              canManage={canManage}
              onMove={(offset) => move(index, offset)}
              onEdit={() => openForm(item)}
              onDelete={() => setDeleting(item)}
            />
          ))}
        </Item>
      )}
      <CategoryFormSheet open={formOpen} onOpenChange={setFormOpen} editing={editing} />
      <ConfirmActionDialog
        open={Boolean(deleting)}
        onOpenChange={(next) => {
          if (!next) setDeleting(null)
        }}
        title="Hapus kategori?"
        description={buildDeleteDescription(deleting)}
        confirmLabel="Hapus Kategori"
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
