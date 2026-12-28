'use client'

import { WarningIcon } from '@phosphor-icons/react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Checkbox } from '@/components/ui/checkbox'
import { Panel } from '@/components/ui/panel'
import { catalogBatchPayloadSchema, type CatalogBatchPayload } from '@/shared/catalog-batch-schemas'
import { formatIdr, formatNumberId } from '@/shared/format'
import { BatchMenusSection } from './catalog-batch-sections'
import { unitLabel } from './proposal-payload'

function buildSummaryText(summary: CatalogBatchPayload['summary']): string {
  return [
    summary.newMenus > 0 ? `${summary.newMenus} menu baru` : '',
    summary.newIngredients > 0 ? `${summary.newIngredients} bahan baru` : '',
    summary.reusedIngredients > 0 ? `${summary.reusedIngredients} bahan dipakai lagi` : '',
    summary.updates > 0 ? `${summary.updates} diubah` : '',
    summary.archives > 0 ? `${summary.archives} diarsipkan` : '',
    summary.deletes > 0 ? `${summary.deletes} dihapus` : ''
  ]
    .filter(Boolean)
    .join(', ')
}

function formatUpdateDiff(upd: CatalogBatchPayload['updates'][number]): string[] {
  const diffs: string[] = []
  if (upd.after.name && upd.after.name !== upd.before.name) {
    diffs.push(`Nama: ${upd.before.name} → ${upd.after.name}`)
  }
  if (upd.after.category && upd.after.category !== upd.before.category) {
    diffs.push(`Kategori: ${upd.before.category} → ${upd.after.category}`)
  }
  if (upd.after.sellPriceIdr !== undefined && upd.after.sellPriceIdr !== upd.before.sellPriceIdr) {
    diffs.push(
      `Harga: ${formatIdr(upd.before.sellPriceIdr)} → ${formatIdr(upd.after.sellPriceIdr)}`
    )
  }
  if (upd.after.qtyDelta !== undefined && upd.after.qtyDelta !== 0) {
    const next = upd.before.stockQty + upd.after.qtyDelta
    diffs.push(`Stok: ${formatNumberId(upd.before.stockQty)} → ${formatNumberId(next)}`)
  }
  if (
    upd.after.minStockThreshold !== undefined &&
    upd.after.minStockThreshold !== upd.before.minStockThreshold
  ) {
    diffs.push(
      `Batas minimum: ${formatNumberId(upd.before.minStockThreshold)} → ${formatNumberId(upd.after.minStockThreshold)}`
    )
  }
  if (upd.replaceIngredients && upd.replaceIngredients.length > 0) {
    diffs.push(`Resep diperbarui (${upd.replaceIngredients.length} bahan)`)
  }
  return diffs.length > 0 ? diffs : ['Tidak ada perubahan nilai']
}

function BatchMutationsSection({
  data,
  excluded,
  selectable,
  onToggleExclude
}: {
  data: CatalogBatchPayload
  excluded: Set<string>
  selectable: boolean
  onToggleExclude?: (id: string) => void
}) {
  return (
    <>
      {data.updates.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <h4 className="text-xs font-medium text-muted-foreground">Perubahan data</h4>
          {data.updates.map((upd) => {
            const isExcluded = excluded.has(upd.id)
            return (
              <Panel
                key={upd.id}
                variant="muted"
                className={isExcluded ? 'p-2.5 opacity-50' : 'p-2.5'}
              >
                <div className="flex items-start gap-2">
                  {selectable && (
                    <Checkbox
                      aria-label={`Sertakan perubahan ${upd.name}`}
                      checked={!isExcluded}
                      onCheckedChange={() => onToggleExclude?.(upd.id)}
                    />
                  )}
                  <div className="min-w-0 text-xs">
                    <p className="font-medium text-foreground">{upd.name}</p>
                    {formatUpdateDiff(upd).map((diff) => (
                      <p key={diff} className="type-numeric text-muted-foreground">
                        {diff}
                      </p>
                    ))}
                  </div>
                </div>
              </Panel>
            )
          })}
        </div>
      )}
      {data.archives.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <h4 className="text-xs font-medium text-muted-foreground">Arsip</h4>
          {data.archives.map((arch) => {
            const isExcluded = excluded.has(arch.id)
            return (
              <div key={arch.id} className="flex items-center gap-2 text-xs">
                {selectable && (
                  <Checkbox
                    aria-label={`Sertakan arsip ${arch.name}`}
                    checked={!isExcluded}
                    onCheckedChange={() => onToggleExclude?.(arch.id)}
                  />
                )}
                <span className={isExcluded ? 'line-through opacity-60' : 'text-foreground'}>
                  {arch.archive ? 'Arsipkan' : 'Aktifkan lagi'} {arch.name}
                </span>
              </div>
            )
          })}
        </div>
      )}
      {data.deletes.length > 0 && (
        <Alert variant="destructive">
          <WarningIcon weight="duotone" aria-hidden="true" />
          <AlertDescription className="space-y-1.5">
            <p className="font-medium">Pindahkan ke Sampah ({data.deletes.length} menu/bahan):</p>
            {data.deletes.map((del) => {
              const isExcluded = excluded.has(del.id)
              return (
                <div key={del.id} className="flex items-center gap-2 text-xs">
                  {selectable && (
                    <Checkbox
                      aria-label={`Sertakan hapus ${del.name}`}
                      checked={!isExcluded}
                      onCheckedChange={() => onToggleExclude?.(del.id)}
                    />
                  )}
                  <span className={isExcluded ? 'line-through opacity-60' : undefined}>
                    {del.name}
                  </span>
                </div>
              )
            })}
          </AlertDescription>
        </Alert>
      )}
    </>
  )
}

export function CatalogBatchPreview({
  payload,
  excludedIds,
  onToggleExclude
}: {
  payload: Record<string, unknown>
  excludedIds?: readonly string[]
  onToggleExclude?: (id: string) => void
}) {
  const parsed = catalogBatchPayloadSchema.safeParse(payload)
  if (!parsed.success) return null
  const data = parsed.data
  const excluded = new Set(excludedIds ?? [])
  const selectable = Boolean(onToggleExclude)
  const summaryText = buildSummaryText(data.summary)
  const excludedUsed = data.newIngredients.filter(
    (ing) =>
      excluded.has(ing.id) &&
      data.newMenus.some(
        (m) =>
          !excluded.has(m.id) &&
          m.ingredients.some((l) => l.isNewIngredient && l.ingredientId === ing.id)
      )
  )

  return (
    <div className="flex min-w-0 flex-col gap-3">
      {summaryText && <p className="text-xs font-medium text-muted-foreground">{summaryText}</p>}
      {excludedUsed.length > 0 && (
        <Alert variant="warning">
          <WarningIcon weight="duotone" aria-hidden="true" />
          <AlertDescription>
            Bahan {excludedUsed.map((item) => item.name).join(', ')} tidak ikut disimpan, sehingga
            tidak dimasukkan ke resep menu terkait.
          </AlertDescription>
        </Alert>
      )}
      <BatchMenusSection
        menus={data.newMenus}
        excluded={excluded}
        selectable={selectable}
        onToggleExclude={onToggleExclude}
      />
      {data.newIngredients.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <h4 className="text-xs font-medium text-muted-foreground">
            Bahan baru ({data.newIngredients.length})
          </h4>
          <div className="flex flex-wrap gap-1.5">
            {data.newIngredients.map((ing) => (
              <div
                key={ing.id}
                className="inline-flex items-center gap-1.5 rounded-md bg-muted px-2 py-1 text-xs"
              >
                {selectable && (
                  <Checkbox
                    aria-label={`Sertakan bahan ${ing.name}`}
                    checked={!excluded.has(ing.id)}
                    onCheckedChange={() => onToggleExclude?.(ing.id)}
                  />
                )}
                <span className={excluded.has(ing.id) ? 'line-through opacity-60' : undefined}>
                  {ing.name} ({unitLabel(ing.unit)})
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
      <BatchMutationsSection
        data={data}
        excluded={excluded}
        selectable={selectable}
        onToggleExclude={onToggleExclude}
      />
      {data.issues.length > 0 && (
        <Alert variant="warning">
          <WarningIcon weight="duotone" aria-hidden="true" />
          <AlertDescription className="space-y-1 text-xs">
            <p className="font-medium">Perlu kamu cek ({data.issues.length}):</p>
            {data.issues.map((issue) => (
              <p key={`${issue.itemName}-${issue.reason}`}>
                {issue.itemName}: {issue.reason}
                {issue.candidates?.length ? ` (pilihan: ${issue.candidates.join(', ')})` : ''}
              </p>
            ))}
          </AlertDescription>
        </Alert>
      )}
    </div>
  )
}
