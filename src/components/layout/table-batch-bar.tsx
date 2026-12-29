'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArchiveIcon,
  ArrowCounterClockwiseIcon,
  PencilSimpleIcon,
  TrashIcon,
  XIcon
} from '@phosphor-icons/react'
import { ConfirmActionDialog } from '@/components/layout/state-views'
import { Badge } from '@/components/ui/badge'
import { getPublicEnv } from '@/shared/env'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Separator } from '@/components/ui/separator'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { toast } from '@/lib/toast'
import type { BatchActionResult } from '@/shared/batch-schemas'

export function useTableSelection(visibleIds: readonly string[]) {
  const [rawSelected, setRawSelected] = useState<string[]>([])
  const lastClickedRef = useRef<string | null>(null)
  const visibleSet = useMemo(() => new Set(visibleIds), [visibleIds])

  const selectedIds = useMemo(
    () => rawSelected.filter((id) => visibleSet.has(id)),
    [rawSelected, visibleSet]
  )
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds])

  const allSelected = visibleIds.length > 0 && selectedIds.length === visibleIds.length
  const someSelected = selectedIds.length > 0 && !allSelected

  const clear = useCallback(() => {
    setRawSelected([])
    lastClickedRef.current = null
  }, [])

  const toggleAll = useCallback(() => {
    if (allSelected) {
      clear()
    } else {
      setRawSelected([...visibleIds])
    }
  }, [allSelected, clear, visibleIds])

  const toggleRow = useCallback(
    (id: string, shiftKey = false) => {
      if (shiftKey && lastClickedRef.current && visibleSet.has(lastClickedRef.current)) {
        const start = visibleIds.indexOf(lastClickedRef.current)
        const end = visibleIds.indexOf(id)
        if (start !== -1 && end !== -1) {
          const [from, to] = start < end ? [start, end] : [end, start]
          const range = visibleIds.slice(from, to + 1)
          setRawSelected((prev) => Array.from(new Set([...prev, ...range])))
          lastClickedRef.current = id
          return
        }
      }
      lastClickedRef.current = id
      setRawSelected((prev) =>
        prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
      )
    },
    [visibleIds, visibleSet]
  )

  return {
    selectedIds,
    selectedCount: selectedIds.length,
    isSelected: (id: string) => selectedSet.has(id),
    allSelected,
    someSelected,
    toggleAll,
    toggleRow,
    clear
  }
}

export function TableSelectCheckbox({
  checked,
  indeterminate = false,
  ariaLabel,
  onToggle
}: {
  checked: boolean
  indeterminate?: boolean
  ariaLabel: string
  onToggle: (shiftKey: boolean) => void
}) {
  return (
    <div className="inline-flex size-9 items-center justify-center align-middle">
      <Checkbox
        checked={checked}
        indeterminate={indeterminate}
        aria-label={ariaLabel}
        onClick={(event) => {
          if (event.shiftKey) {
            event.preventDefault()
            onToggle(true)
          }
        }}
        onCheckedChange={() => onToggle(false)}
      />
    </div>
  )
}

export function ArchiveScopeTabs({
  archived,
  onChange
}: {
  archived: boolean
  onChange: (nextArchived: boolean) => void
}) {
  return (
    <ToggleGroup
      variant="outline"
      spacing={0}
      aria-label="Filter status arsip"
      value={[archived ? 'archived' : 'active']}
      onValueChange={(next) => {
        const picked = next[0]
        if (picked === 'active' || picked === 'archived') {
          onChange(picked === 'archived')
        }
      }}
    >
      <ToggleGroupItem value="active">Aktif</ToggleGroupItem>
      <ToggleGroupItem value="archived">Arsip</ToggleGroupItem>
    </ToggleGroup>
  )
}

export function TableBatchBar({
  selectedCount,
  pending = false,
  archived = false,
  onClear,
  onBatchUpdate,
  onBatchArchive,
  onBatchDelete
}: {
  selectedCount: number
  pending?: boolean
  archived?: boolean
  onClear: () => void
  onBatchUpdate?: () => void
  onBatchArchive?: () => void
  onBatchDelete?: () => void
}) {
  useEffect(() => {
    if (selectedCount === 0) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClear()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [selectedCount, onClear])

  if (selectedCount === 0) return null

  return (
    <div className="sticky bottom-3 z-20 pt-1 pb-[env(safe-area-inset-bottom)]">
      <Card
        role="region"
        aria-label="Aksi data terpilih"
        className="ui-reveal-enter flex flex-col gap-2.5 p-3 shadow-[var(--shadow-float)] sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex items-center justify-between gap-2 sm:justify-start">
          <Badge variant="secondary" className="type-numeric">
            {selectedCount} dipilih
          </Badge>
          <Button
            type="button"
            variant="ghost"
            disabled={pending}
            onClick={onClear}
            className="gap-1"
          >
            <XIcon aria-hidden="true" />
            <span>Batal</span>
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onBatchUpdate && (
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={onBatchUpdate}
              className="min-h-10 flex-1 sm:min-h-9 sm:flex-none"
            >
              <PencilSimpleIcon weight="duotone" data-icon="inline-start" aria-hidden="true" />
              <span>Ubah Massal</span>
            </Button>
          )}
          {onBatchArchive && (
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={onBatchArchive}
              className="min-h-10 flex-1 sm:min-h-9 sm:flex-none"
            >
              {archived ? (
                <ArrowCounterClockwiseIcon
                  weight="duotone"
                  data-icon="inline-start"
                  aria-hidden="true"
                />
              ) : (
                <ArchiveIcon weight="duotone" data-icon="inline-start" aria-hidden="true" />
              )}
              <span>{archived ? 'Pulihkan' : 'Arsipkan'}</span>
            </Button>
          )}
          {onBatchDelete && (onBatchUpdate || onBatchArchive) && (
            <Separator orientation="vertical" className="hidden h-5 sm:block" />
          )}
          {onBatchDelete && (
            <Button
              type="button"
              variant="destructive"
              disabled={pending}
              onClick={onBatchDelete}
              className="min-h-10 flex-1 sm:min-h-9 sm:flex-none"
            >
              <TrashIcon weight="duotone" data-icon="inline-start" aria-hidden="true" />
              <span>Hapus</span>
            </Button>
          )}
        </div>
      </Card>
    </div>
  )
}

export function BatchDeleteConfirmDialog({
  open,
  onOpenChange,
  entityLabel,
  selectedNames,
  pending,
  onConfirm
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  entityLabel: string
  selectedNames: readonly string[]
  pending: boolean
  onConfirm: () => void
}) {
  const count = selectedNames.length
  const sample = selectedNames.slice(0, 2).join(', ')
  const extra = count > 2 ? `, +${count - 2} lainnya` : ''
  return (
    <ConfirmActionDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Pindahkan ${count} ${entityLabel} ke Sampah?`}
      description={`${sample ? `${sample}${extra}. ` : ''}Data masih bisa dipulihkan dari halaman Sampah selama ${getPublicEnv().NEXT_PUBLIC_TRASH_RETENTION_DAYS} hari.`}
      confirmLabel={`Pindahkan ${count} ke Sampah`}
      destructive
      pending={pending}
      onConfirm={onConfirm}
    />
  )
}

export function notifyBatchActionResult(
  result: BatchActionResult,
  successText: string,
  undoAction?: { label: string; onClick: () => void }
) {
  if (result.processedCount > 0) {
    const skippedNote =
      result.skippedCount > 0
        ? `${result.skippedCount} data dilewati: ${result.skippedItems[0]?.reason ?? 'tidak memenuhi syarat.'}`
        : undefined
    if (undoAction) {
      toast.info(successText, { description: skippedNote, action: undoAction })
    } else {
      toast.success(successText, { description: skippedNote })
    }
  } else if (result.skippedCount > 0) {
    toast.warning('Tidak ada data yang diubah', {
      description: result.skippedItems[0]?.reason ?? 'Seluruh data terpilih tidak memenuhi syarat.'
    })
  }
}
