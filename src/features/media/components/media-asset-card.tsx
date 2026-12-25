'use client'

import Image from 'next/image'
import { FilePdfIcon, TrashIcon } from '@phosphor-icons/react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { MediaAssetCategory } from '@/shared/enums'
import { formatDateTimeId } from '@/shared/format'
import type { MediaAsset } from '../types'

export const MEDIA_CATEGORY_LABELS: Record<MediaAssetCategory, string> = {
  product: 'Foto Barang',
  workspace_logo: 'Logo Toko',
  cashflow_receipt: 'Bukti Kas',
  document: 'Dokumen'
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function MediaAssetCard({
  asset,
  canManage,
  onDelete
}: {
  asset: MediaAsset
  canManage: boolean
  onDelete: (asset: MediaAsset) => void
}) {
  const isImage = asset.mimeType.startsWith('image/')
  return (
    <li className="group/media flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card">
      <a
        href={asset.url}
        target="_blank"
        rel="noopener noreferrer"
        className="relative block aspect-[4/3] bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        aria-label={`Buka ${asset.originalName}`}
      >
        {isImage ? (
          <Image
            src={asset.url}
            alt={asset.originalName}
            fill
            unoptimized
            sizes="(min-width: 1280px) 20vw, (min-width: 768px) 30vw, 50vw"
            className="object-cover"
          />
        ) : (
          <span className="flex size-full items-center justify-center text-muted-foreground">
            <FilePdfIcon weight="duotone" className="size-10" aria-hidden="true" />
          </span>
        )}
      </a>
      <div className="flex min-w-0 flex-col gap-1.5 p-3">
        <p className="truncate text-sm font-medium text-foreground" title={asset.originalName}>
          {asset.originalName}
        </p>
        <div className="flex items-center justify-between gap-2">
          <Badge variant="secondary" className="shrink-0">
            {MEDIA_CATEGORY_LABELS[asset.category]}
          </Badge>
          <span className="type-numeric truncate text-xs text-muted-foreground">
            {formatBytes(asset.sizeBytes)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <time dateTime={asset.createdAt} className="truncate text-xs text-muted-foreground">
            {formatDateTimeId(asset.createdAt)}
          </time>
          {canManage && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Hapus ${asset.originalName}`}
              onClick={() => onDelete(asset)}
            >
              <TrashIcon aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>
    </li>
  )
}
