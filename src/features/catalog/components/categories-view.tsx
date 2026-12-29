'use client'

import { useMemo, useState } from 'react'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import { PageHeader, PageHeaderButton, PageHeaderLink } from '@/components/layout/page-header'
import {
  ConfirmActionDialog,
  DataEmptyState,
  DataErrorState,
  DataLoadingState
} from '@/components/layout/state-views'
import { Button } from '@/components/ui/button'
import { getPublicEnv } from '@/shared/env'
import { Item } from '@/components/ui/item'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAuthMeQuery } from '@/features/auth'
import { useUrlParamState } from '@/hooks/use-table-state'
import { getDefaultCategory } from '@/shared/constants'
import type { ProductItemType } from '@/shared/enums'
import { hasPermission } from '@/shared/permissions'
import { useCategoriesQuery, useCategoryMutations } from '../hooks/use-categories'
import type { ProductCategory } from '../types'
import { CategoryFormSheet } from './category-form-sheet'
import { CategoryRow } from './category-row'

const CATEGORY_TABS = ['menu', 'bahan'] as const
type CategoryTab = (typeof CATEGORY_TABS)[number]

function buildDeleteDescription(item: ProductCategory | null): string {
  if (!item) return ''
  const isMaterial = item.itemType === 'raw_material'
  const fallback = getDefaultCategory(item.itemType)
  const noun = isMaterial ? 'bahan' : 'menu'
  const moved =
    item.productCount > 0 ? `${item.productCount} ${noun} di dalamnya pindah ke ${fallback}. ` : ''
  return `${moved}Kategori ${item.name} dapat dikembalikan selama ${getPublicEnv().NEXT_PUBLIC_TRASH_RETENTION_DAYS} hari, tetapi ${noun}nya tidak ikut pindah kembali.`
}

function CategoryListBody({
  itemType,
  items,
  isPending,
  isError,
  canManage,
  onRetry,
  onAdd,
  onMove,
  onEdit,
  onDelete
}: {
  itemType: ProductItemType
  items: readonly ProductCategory[]
  isPending: boolean
  isError: boolean
  canManage: boolean
  onRetry: () => void
  onAdd: () => void
  onMove: (index: number, offset: -1 | 1) => void
  onEdit: (item: ProductCategory) => void
  onDelete: (item: ProductCategory) => void
}) {
  const isMaterial = itemType === 'raw_material'
  if (isPending) return <DataLoadingState />
  if (isError) return <DataErrorState onRetry={onRetry} />
  if (items.length === 0) {
    return (
      <DataEmptyState
        title={isMaterial ? 'Belum ada kategori bahan' : 'Belum ada kategori menu'}
        description={
          isMaterial
            ? 'Kelompokkan bahan baku, misalnya Biji Kopi, Susu, dan Kemasan.'
            : 'Kelompokkan menu, misalnya Kopi, Makanan, dan Camilan.'
        }
        action={
          canManage ? (
            <Button type="button" variant="outline" onClick={onAdd}>
              {isMaterial ? 'Tambah Kategori Bahan' : 'Tambah Kategori Menu'}
            </Button>
          ) : undefined
        }
      />
    )
  }
  return (
    <Item variant="outline" render={<ol />} className="block gap-0 overflow-hidden p-0">
      {items.map((item, index) => (
        <CategoryRow
          key={item.id}
          item={item}
          isFirst={index === 0}
          isLast={index === items.length - 1}
          canManage={canManage}
          showOrderControls={!isMaterial}
          onMove={(offset) => onMove(index, offset)}
          onEdit={() => onEdit(item)}
          onDelete={() => onDelete(item)}
        />
      ))}
    </Item>
  )
}

export function CategoriesView() {
  const meQuery = useAuthMeQuery(true)
  const routes = useDashboardRoutes()
  const canManage = hasPermission(
    meQuery.data?.activeWorkspace?.effectivePermissions ?? [],
    'products:manage'
  )
  const [tab, setTab] = useUrlParamState<CategoryTab>('tipe', 'menu', CATEGORY_TABS)
  const itemType: ProductItemType = tab === 'bahan' ? 'raw_material' : 'finished_good'
  const isMaterial = itemType === 'raw_material'
  const query = useCategoriesQuery(itemType)
  const { reorder, remove } = useCategoryMutations()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<ProductCategory | null>(null)
  const [deleting, setDeleting] = useState<ProductCategory | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const items = useMemo(() => {
    const raw = query.data ?? []
    return isMaterial ? [...raw].sort((a, b) => a.name.localeCompare(b.name, 'id')) : raw
  }, [isMaterial, query.data])

  function openForm(item: ProductCategory | null) {
    setEditing(item)
    setFormOpen(true)
  }

  function move(index: number, offset: -1 | 1) {
    const ordered = [...items]
    const [moved] = ordered.splice(index, 1)
    if (!moved) return
    ordered.splice(index + offset, 0, moved)
    reorder.mutate({ ordered, itemType })
    setAnnouncement(`${moved.name} sekarang di urutan ${index + offset + 1} dari ${items.length}.`)
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Kategori"
        description={
          isMaterial
            ? 'Kelompok bahan untuk stok dan belanja. Tidak tampil di kasir.'
            : 'Urutan di sini sama dengan urutan tab di kasir.'
        }
        actions={
          <>
            {canManage && (
              <PageHeaderButton onClick={() => openForm(null)}>
                {isMaterial ? 'Tambah Kategori Bahan' : 'Tambah Kategori Menu'}
              </PageHeaderButton>
            )}
            <PageHeaderLink
              href={isMaterial ? `${routes.PRODUCTS}?tipe=bahan` : routes.PRODUCTS}
              variant="outline"
            >
              Menu &amp; Stok
            </PageHeaderLink>
          </>
        }
      />
      <p role="status" className="sr-only">
        {announcement}
      </p>
      <Tabs
        value={tab}
        onValueChange={(next) => {
          setTab(next === 'bahan' ? 'bahan' : 'menu')
          setAnnouncement('')
        }}
        className="gap-4"
      >
        <TabsList aria-label="Jenis kategori">
          <TabsTrigger value="menu">Menu Jual</TabsTrigger>
          <TabsTrigger value="bahan">Bahan Baku</TabsTrigger>
        </TabsList>
        <TabsContent value={tab}>
          <CategoryListBody
            itemType={itemType}
            items={items}
            isPending={query.isPending}
            isError={query.isError}
            canManage={canManage}
            onRetry={() => void query.refetch()}
            onAdd={() => openForm(null)}
            onMove={move}
            onEdit={(item) => openForm(item)}
            onDelete={setDeleting}
          />
        </TabsContent>
      </Tabs>
      <CategoryFormSheet
        open={formOpen}
        onOpenChange={setFormOpen}
        editing={editing}
        itemType={itemType}
      />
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
