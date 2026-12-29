'use client'

import { useEffect, useRef } from 'react'
import { Card } from '@/components/ui/card'
import {
  StarterDraftSkeleton,
  StarterFallbackAlert,
  StarterGroupSection,
  StarterPanelHeader
} from '@/features/onboarding/components/onboarding-starter-sections'
import {
  hasMatchingCustomStarter,
  resolveStarterItems
} from '@/features/onboarding/hooks/onboarding-draft-helpers'
import {
  useRegenerateStarterDraftMutation,
  useStarterMenuDraftQuery
} from '@/features/onboarding/hooks/use-onboarding'
import type { OnboardingDraft } from '@/features/onboarding/types'
import { formatBusinessType } from '@/shared/format'

function StarterGroupedLists({
  businessType,
  samples,
  excludedSet,
  onToggle
}: {
  businessType: string
  samples: ReturnType<typeof resolveStarterItems>
  excludedSet: Set<string>
  onToggle: (sku: string, checked: boolean) => void
}) {
  const menuItems = samples.filter((item) => item.itemType !== 'raw_material')
  const rawItems = samples.filter((item) => item.itemType === 'raw_material')
  return (
    <div>
      <StarterGroupSection
        kind="finished_good"
        businessType={businessType}
        samples={menuItems}
        excludedSet={excludedSet}
        onToggle={onToggle}
      />
      <StarterGroupSection
        kind="raw_material"
        businessType={businessType}
        samples={rawItems}
        excludedSet={excludedSet}
        withTopBorder={menuItems.length > 0}
        onToggle={onToggle}
      />
    </div>
  )
}

export function StarterPackPanel({
  draft,
  onChange
}: {
  draft: OnboardingDraft
  onChange: (patch: Partial<OnboardingDraft>) => void
}) {
  const trimmedLabel = draft.businessTypeLabel.trim()
  const isCustomType = draft.businessType === 'other_fnb' && trimmedLabel.length >= 2
  const hasCustom = hasMatchingCustomStarter(draft)
  const appliedSigRef = useRef<string | null>(null)
  const draftQuery = useStarterMenuDraftQuery({
    businessTypeLabel: trimmedLabel,
    workspaceName: draft.workspaceName,
    enabled: isCustomType && !hasCustom
  })
  const regenerate = useRegenerateStarterDraftMutation()

  useEffect(() => {
    if (!isCustomType || hasCustom || !draftQuery.data) return
    const sig = `${trimmedLabel.toLowerCase()}:${draftQuery.dataUpdatedAt}`
    if (appliedSigRef.current === sig) return
    appliedSigRef.current = sig
    onChange({
      customStarterLabel: trimmedLabel,
      customStarterItems: draftQuery.data.items,
      customStarterSource: draftQuery.data.source,
      excludedStarterSkus: []
    })
  }, [draftQuery.data, draftQuery.dataUpdatedAt, hasCustom, isCustomType, onChange, trimmedLabel])

  const samples = resolveStarterItems(draft)
  const excludedSet = new Set(draft.excludedStarterSkus)
  const selectedCount = samples.filter((item) => !excludedSet.has(item.sku)).length
  const allSelected = samples.length > 0 && selectedCount === samples.length
  const isGenerating =
    isCustomType && ((!hasCustom && draftQuery.isPending) || regenerate.isPending)
  const isFallback =
    isCustomType &&
    !isGenerating &&
    (draftQuery.isError || (hasCustom && draft.customStarterSource === 'fallback'))
  const businessLabel = formatBusinessType(draft.businessType, draft.businessTypeLabel)

  function handleToggleItem(sku: string, checked: boolean) {
    onChange({
      excludedStarterSkus: checked
        ? draft.excludedStarterSkus.filter((entry) => entry !== sku)
        : [...new Set([...draft.excludedStarterSkus, sku])]
    })
  }

  function handleRegenerate() {
    regenerate.mutate(
      {
        businessTypeLabel: trimmedLabel,
        ...(draft.workspaceName.trim() ? { workspaceName: draft.workspaceName.trim() } : {})
      },
      {
        onSuccess: (result) => {
          appliedSigRef.current = `${trimmedLabel.toLowerCase()}:manual:${Date.now()}`
          onChange({
            customStarterLabel: trimmedLabel,
            customStarterItems: result.items,
            customStarterSource: result.source,
            excludedStarterSkus: []
          })
        }
      }
    )
  }

  return (
    <div className="flex flex-col gap-3">
      {isFallback && (
        <StarterFallbackAlert
          businessLabel={businessLabel}
          pending={regenerate.isPending}
          onRetry={handleRegenerate}
        />
      )}
      <Card className="block gap-0 overflow-hidden rounded-2xl py-0">
        <StarterPanelHeader
          isCustomType={isCustomType}
          businessLabel={businessLabel}
          isGenerating={isGenerating}
          selectedCount={selectedCount}
          totalCount={samples.length}
          allSelected={allSelected}
          onRegenerate={handleRegenerate}
          onToggleAll={() =>
            onChange({
              excludedStarterSkus: allSelected ? samples.map((item) => item.sku) : []
            })
          }
        />
        {isGenerating ? (
          <StarterDraftSkeleton label={businessLabel} />
        ) : (
          <StarterGroupedLists
            businessType={draft.businessType}
            samples={samples}
            excludedSet={excludedSet}
            onToggle={handleToggleItem}
          />
        )}
        <div className="border-t border-border bg-[var(--surface-footer)] px-4 py-2 text-[13px] text-muted-foreground">
          {isCustomType && hasCustom && draft.customStarterSource === 'ai'
            ? 'Menu jual dan bahan baku disusun otomatis sesuai jenis usahamu. Semua data bisa diubah kapan saja.'
            : 'Tenang, nama, harga, dan stok contoh bisa diubah atau dihapus kapan saja.'}
        </div>
      </Card>
    </div>
  )
}
