'use client'

import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import {
  BUSINESS_TYPE_LABELS,
  formatStarterMeta,
  formatStarterValue,
  STARTER_PRODUCT_TEMPLATES
} from '@/features/onboarding/components/onboarding-preview'
import type { OnboardingDraft } from '@/features/onboarding/types'

export function StarterPackPanel({
  draft,
  onChange
}: {
  draft: OnboardingDraft
  onChange: (patch: Partial<OnboardingDraft>) => void
}) {
  const samples = STARTER_PRODUCT_TEMPLATES[draft.businessType]
  const excludedSet = new Set(draft.excludedStarterSkus)
  const selectedCount = samples.filter((item) => !excludedSet.has(item.sku)).length
  const allSelected = selectedCount === samples.length

  function toggleItem(sku: string, checked: boolean) {
    const next = checked
      ? draft.excludedStarterSkus.filter((entry) => entry !== sku)
      : [...new Set([...draft.excludedStarterSkus, sku])]
    onChange({ excludedStarterSkus: next })
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-[var(--surface-footer)] px-4 py-2.5 text-[13px]">
        <span className="font-medium text-foreground">
          Contoh {BUSINESS_TYPE_LABELS[draft.businessType]} ·{' '}
          <span className="type-numeric text-muted-foreground">
            {selectedCount} dari {samples.length} dipilih
          </span>
        </span>
        <Button
          type="button"
          variant="ghost"
          size="xs"
          onClick={() =>
            onChange({
              excludedStarterSkus: allSelected ? samples.map((item) => item.sku) : []
            })
          }
        >
          {allSelected ? 'Kosongkan' : 'Pilih semua'}
        </Button>
      </div>

      <ul className="divide-y divide-border px-4">
        {samples.map((item) => {
          const checked = !excludedSet.has(item.sku)
          const checkboxId = `starter-item-${draft.businessType}-${item.sku.toLowerCase()}`
          return (
            <li key={item.sku} className="flex items-center gap-3 py-3 text-sm">
              <Checkbox
                id={checkboxId}
                checked={checked}
                onCheckedChange={(value) => toggleItem(item.sku, Boolean(value))}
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

      <div className="border-t border-border bg-[var(--surface-footer)] px-4 py-2 text-[13px] text-muted-foreground">
        Tenang, nama, harga, dan stok contoh bisa diubah atau dihapus kapan saja.
      </div>
    </div>
  )
}
