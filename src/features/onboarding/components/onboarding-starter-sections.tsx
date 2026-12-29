'use client'

import {
  ArrowsClockwiseIcon,
  ForkKnifeIcon,
  PackageIcon,
  WarningCircleIcon
} from '@phosphor-icons/react'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import {
  formatStarterMeta,
  formatStarterValue
} from '@/features/onboarding/components/onboarding-preview'
import type { StarterProductTemplate } from '@/shared/starter-templates'

export function StarterDraftSkeleton({ label }: { label: string }) {
  return (
    <div role="status" className="flex flex-col gap-3 px-4 py-4">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Spinner aria-hidden="true" />
        <span>Menyusun rancangan menu & bahan baku {label}…</span>
      </div>
      {[0, 1, 2, 3].map((row) => (
        <div key={row} className="flex items-center justify-between gap-3 py-1">
          <div className="flex flex-1 flex-col gap-1.5">
            <Skeleton className="h-4 w-2/5 rounded-md" />
            <Skeleton className="h-3.5 w-1/4 rounded-md" />
          </div>
          <Skeleton className="h-4 w-16 rounded-md" />
        </div>
      ))}
    </div>
  )
}

export function StarterFallbackAlert({
  businessLabel,
  pending,
  onRetry
}: {
  businessLabel: string
  pending: boolean
  onRetry: () => void
}) {
  return (
    <Alert variant="warning" role="status">
      <WarningCircleIcon aria-hidden="true" />
      <AlertTitle>Menampilkan contoh bawaan</AlertTitle>
      <AlertDescription>
        Rancangan otomatis untuk {businessLabel} belum tersedia saat ini. Kamu tetap bisa
        melanjutkan atau mencoba membuat ulang.
      </AlertDescription>
      <AlertAction>
        <Button type="button" variant="outline" disabled={pending} onClick={onRetry}>
          Coba lagi
        </Button>
      </AlertAction>
    </Alert>
  )
}

export function StarterGroupSection({
  kind,
  businessType,
  samples,
  excludedSet,
  withTopBorder,
  onToggle
}: {
  kind: 'finished_good' | 'raw_material'
  businessType: string
  samples: readonly StarterProductTemplate[]
  excludedSet: Set<string>
  withTopBorder?: boolean
  onToggle: (sku: string, checked: boolean) => void
}) {
  if (samples.length === 0) return null
  const isRaw = kind === 'raw_material'
  const selectedCount = samples.filter((item) => !excludedSet.has(item.sku)).length
  const Icon = isRaw ? PackageIcon : ForkKnifeIcon
  return (
    <div className={withTopBorder ? 'border-t border-border' : undefined}>
      <div className="flex items-center justify-between gap-2 bg-muted/30 px-4 py-2 text-xs font-medium text-muted-foreground">
        <span className="flex items-center gap-1.5 text-foreground">
          <Icon className="size-3.5 shrink-0" weight="duotone" aria-hidden="true" />
          <span>{isRaw ? 'Bahan baku' : 'Menu jual'}</span>
          <span className="font-normal text-muted-foreground">
            · {isRaw ? 'Stok dapur' : 'Tampil di kasir'}
          </span>
        </span>
        <span className="type-numeric shrink-0">
          {selectedCount}/{samples.length} dipilih
        </span>
      </div>
      <ul className="divide-y divide-border px-4">
        {samples.map((item) => {
          const checked = !excludedSet.has(item.sku)
          const checkboxId = `starter-item-${businessType}-${item.sku.toLowerCase()}`
          return (
            <li key={item.sku} className="flex items-center gap-3 py-3 text-sm">
              <Checkbox
                id={checkboxId}
                aria-label={item.name}
                checked={checked}
                onCheckedChange={(value) => onToggle(item.sku, Boolean(value))}
              />
              <Label
                htmlFor={checkboxId}
                className="flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-3 font-normal"
              >
                <span className="min-w-0">
                  <span
                    className={
                      checked
                        ? 'block truncate font-medium text-foreground'
                        : 'block truncate font-medium text-muted-foreground line-through'
                    }
                  >
                    {item.name}
                  </span>
                  <span className="block text-[13px] text-muted-foreground">
                    {formatStarterMeta(item)}
                  </span>
                </span>
                <span className="type-numeric shrink-0 font-medium text-foreground">
                  {formatStarterValue(item)}
                </span>
              </Label>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export function StarterPanelHeader({
  isCustomType,
  businessLabel,
  isGenerating,
  selectedCount,
  totalCount,
  allSelected,
  onRegenerate,
  onToggleAll
}: {
  isCustomType: boolean
  businessLabel: string
  isGenerating: boolean
  selectedCount: number
  totalCount: number
  allSelected: boolean
  onRegenerate: () => void
  onToggleAll: () => void
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-[var(--surface-footer)] px-4 py-2.5 text-[13px]">
      <span className="font-medium text-foreground">
        {isCustomType ? `Rancangan ${businessLabel}` : `Contoh ${businessLabel}`} ·{' '}
        <span className="type-numeric text-muted-foreground">
          {isGenerating ? 'menyiapkan…' : `${selectedCount} dari ${totalCount} dipilih`}
        </span>
      </span>
      <div className="flex items-center gap-1">
        {isCustomType && (
          <Button
            type="button"
            variant="ghost"
            disabled={isGenerating}
            onClick={onRegenerate}
            className="gap-1.5"
          >
            <ArrowsClockwiseIcon weight="duotone" aria-hidden="true" />
            <span>Buat ulang</span>
          </Button>
        )}
        <Button type="button" variant="ghost" disabled={isGenerating} onClick={onToggleAll}>
          {allSelected ? 'Kosongkan' : 'Pilih semua'}
        </Button>
      </div>
    </div>
  )
}
