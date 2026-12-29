'use client'

import { useState } from 'react'
import { PageHeaderButton } from '@/components/layout/page-header'
import {
  AccessDeniedState,
  ConfirmActionDialog,
  DataEmptyState,
  DataErrorState,
  DataLoadingState
} from '@/components/layout/state-views'
import { Input } from '@/components/ui/input'
import { getPublicEnv } from '@/shared/env'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { useAuthMeQuery } from '@/features/auth'
import {
  useCursorStack,
  useDebouncedValue,
  useUrlParamState,
  useUrlSearchValue
} from '@/hooks/use-table-state'
import { MEDIA_ASSET_CATEGORIES, type MediaAssetCategory } from '@/shared/enums'
import { hasPermission } from '@/shared/permissions'
import { useMediaAssetsQuery, useMediaMutations } from '../hooks/use-media'
import type { MediaAsset } from '../types'
import { formatBytes } from '@/shared/file-size'
import { MEDIA_CATEGORY_LABELS, MediaAssetCard } from './media-asset-card'
import { MediaUploadZone } from './media-upload-zone'

type CategoryFilter = 'all' | MediaAssetCategory
const CATEGORY_OPTIONS: readonly CategoryFilter[] = ['all', ...MEDIA_ASSET_CATEGORIES]

function MediaFilterBar({
  search,
  category,
  onSearchChange,
  onCategoryChange
}: {
  search: string
  category: CategoryFilter
  onSearchChange: (next: string) => void
  onCategoryChange: (next: CategoryFilter) => void
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Input
        type="search"
        name="media-search"
        autoComplete="off"
        placeholder="Cari nama berkas…"
        aria-label="Cari nama berkas"
        value={search}
        onChange={(event) => onSearchChange(event.target.value)}
        className="w-full sm:w-64"
      />
      <Select
        value={category}
        onValueChange={(next) => {
          if (next && CATEGORY_OPTIONS.includes(next as CategoryFilter)) {
            onCategoryChange(next as CategoryFilter)
          }
        }}
      >
        <SelectTrigger className="w-44" aria-label="Filter kategori media">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value="all">Semua kategori</SelectItem>
            {MEDIA_ASSET_CATEGORIES.map((cat) => (
              <SelectItem key={cat} value={cat}>
                {MEDIA_CATEGORY_LABELS[cat]}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </div>
  )
}

function MediaPager({
  hasPrevious,
  hasMore,
  isFetching,
  onPrevious,
  onNext
}: {
  hasPrevious: boolean
  hasMore: boolean
  isFetching: boolean
  onPrevious: () => void
  onNext: () => void
}) {
  if (!hasPrevious && !hasMore) return null
  return (
    <div className="flex justify-end gap-2">
      <PageHeaderButton
        variant="outline"
        disabled={!hasPrevious || isFetching}
        onClick={onPrevious}
      >
        Sebelumnya
      </PageHeaderButton>
      <PageHeaderButton variant="outline" disabled={!hasMore || isFetching} onClick={onNext}>
        Berikutnya
      </PageHeaderButton>
    </div>
  )
}

export function MediaGalleryView() {
  const meQuery = useAuthMeQuery(true)
  const permissions = meQuery.data?.activeWorkspace?.effectivePermissions ?? []
  const canRead = hasPermission(permissions, 'media:read')
  const canManage = hasPermission(permissions, 'media:manage')
  const [category, setCategory] = useUrlParamState<CategoryFilter>(
    'mediaCategory',
    'all',
    CATEGORY_OPTIONS
  )
  const [search, setSearch] = useUrlSearchValue('mediaQ')
  const debounced = useDebouncedValue(search, 250)
  const cursor = useCursorStack()
  const [deleting, setDeleting] = useState<MediaAsset | null>(null)
  const query = useMediaAssetsQuery(
    {
      category: category === 'all' ? undefined : category,
      q: debounced || undefined,
      cursor: cursor.currentCursor,
      limit: 24
    },
    canRead
  )
  const mutations = useMediaMutations()
  const items = query.data?.items ?? []

  if (meQuery.isPending) return <DataLoadingState rows={3} />
  if (!canRead) return <AccessDeniedState />

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-base font-semibold">Galeri Media</h2>
          <p className="text-sm text-muted-foreground">
            Satu tempat untuk foto menu, logo toko, bukti kas, dan dokumen.
            {query.data && (
              <span className="type-numeric">
                {' '}
                {query.data.totalCount} berkas · {formatBytes(query.data.totalBytes)} terpakai.
              </span>
            )}
          </p>
        </div>
      </div>

      {canManage && (
        <MediaUploadZone
          pending={mutations.upload.isPending}
          onUpload={(file, cat) => mutations.upload.mutate({ file, category: cat })}
        />
      )}

      <MediaFilterBar
        search={search}
        category={category}
        onSearchChange={(next) => {
          setSearch(next)
          cursor.reset()
        }}
        onCategoryChange={(next) => {
          setCategory(next)
          cursor.reset()
        }}
      />

      {query.isPending ? (
        <DataLoadingState rows={3} />
      ) : query.isError ? (
        <DataErrorState onRetry={() => void query.refetch()} />
      ) : items.length === 0 ? (
        <DataEmptyState
          title="Belum ada berkas"
          description="Berkas yang diunggah akan tampil di sini dan bisa dipakai ulang di seluruh toko."
        />
      ) : (
        <ul
          aria-label="Daftar berkas media"
          className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4"
        >
          {items.map((asset) => (
            <MediaAssetCard
              key={asset.id}
              asset={asset}
              canManage={canManage}
              onDelete={setDeleting}
            />
          ))}
        </ul>
      )}

      <MediaPager
        hasPrevious={cursor.hasPrevious}
        hasMore={query.data?.hasMore ?? false}
        isFetching={query.isFetching}
        onPrevious={cursor.goPrevious}
        onNext={() => cursor.goNext(query.data?.nextCursor ?? null)}
      />

      <ConfirmActionDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) setDeleting(null)
        }}
        title="Pindahkan berkas ke Tempat Sampah?"
        description={`${deleting?.originalName ?? 'Berkas'} masih bisa dipulihkan selama ${getPublicEnv().NEXT_PUBLIC_TRASH_RETENTION_DAYS} hari sebelum dihapus permanen.`}
        confirmLabel="Pindahkan ke Sampah"
        destructive
        pending={mutations.remove.isPending}
        onConfirm={() => {
          if (!deleting) return
          mutations.remove.mutate(deleting.id, { onSuccess: () => setDeleting(null) })
        }}
      />
    </div>
  )
}
