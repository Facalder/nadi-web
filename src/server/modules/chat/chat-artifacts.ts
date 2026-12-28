import 'server-only'
import { redactFreeTextPii } from '@/server/modules/hitl/hitl-pii-redactor'
import {
  assessStoreDataGaps,
  buildStarterSeedProposalDraft
} from '@/server/modules/hitl/hitl-starter-recommendations'
import type { GeneratedProposalDraft } from '@/server/modules/hitl/hitl.types'
import {
  WORKFLOW_ACTION_LABELS,
  WORKFLOW_EXECUTION_MODE_LABELS,
  type WorkflowActionConfig,
  WORKFLOW_TRIGGER_LABELS,
  type ChatWorkflowActionValue,
  type ChatWorkflowTriggerValue
} from '@/shared/chat-schemas'
import { formatIdr } from '@/shared/format'
import { hasPermission } from '@/shared/permissions'
import type { ChatStoreContext } from './chat-context'
import type { ParsedChatAction } from './chat-intent'
import {
  buildCalendarEventCreateArtifact,
  buildCashflowCreateArtifact,
  buildCustomersCreateArtifact,
  buildProductsCreateArtifact,
  buildRoleCreateArtifact
} from './chat-module-artifacts'
import { buildCatalogBatchArtifact } from './chat-catalog-batch'
import { buildMenuCreateArtifact } from './chat-menu-artifacts'
import {
  buildPriceChangeArtifact,
  buildPurchaseOrderArtifact,
  buildStockAdjustArtifact
} from './chat-catalog-artifacts'
import { buildSupplierRecommendationArtifact, type ChatGrounding } from './chat-supplier-artifacts'

const ALTERNATIVE_PROMO_POOL: ReadonlyArray<{
  name: string
  discountValue: number
  durationDays: number
}> = [
  { name: 'Promo Paket Bundling Siang', discountValue: 12, durationDays: 7 },
  { name: 'Promo Jam Santai Sore', discountValue: 15, durationDays: 5 },
  { name: 'Promo Pelanggan Setia', discountValue: 10, durationDays: 14 },
  { name: 'Promo Akhir Pekan Seru', discountValue: 12, durationDays: 3 },
  { name: 'Promo Minuman & Camilan', discountValue: 10, durationDays: 7 },
  { name: 'Promo Spesial Awal Pekan', discountValue: 8, durationDays: 4 }
]

function promoSlugOf(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40) || 'default'
  )
}

function resolveDistinctPromo(
  action: Extract<ParsedChatAction, { kind: 'promo' }>,
  ctx: ChatStoreContext
): {
  name: string
  discountValue: number
  durationDays: number
  dedupeKey: string
  shifted: boolean
} {
  const takenNames = new Set(ctx.activePromos.map((p) => p.name.trim().toLowerCase()))
  const takenKeys = new Set(ctx.pendingProposals.map((p) => p.dedupeKey))
  const takenTitles = new Set(ctx.pendingProposals.map((p) => p.title.trim().toLowerCase()))

  const isTaken = (name: string) => {
    const slug = promoSlugOf(name)
    return (
      takenNames.has(name.toLowerCase()) ||
      takenKeys.has(`chat:promo:${slug}`) ||
      Array.from(takenTitles).some((title) => title.includes(name.toLowerCase()))
    )
  }

  const cleanRequested = redactFreeTextPii(action.name).trim()
  if (!isTaken(cleanRequested)) {
    return {
      name: cleanRequested,
      discountValue: action.discountValue,
      durationDays: action.durationDays,
      dedupeKey: `chat:promo:${promoSlugOf(cleanRequested)}`,
      shifted: false
    }
  }
  for (const alt of ALTERNATIVE_PROMO_POOL) {
    if (!isTaken(alt.name)) {
      return { ...alt, dedupeKey: `chat:promo:${promoSlugOf(alt.name)}`, shifted: true }
    }
  }
  const uniqueName = `${cleanRequested} #${crypto.randomUUID().slice(0, 4).toUpperCase()}`.slice(
    0,
    80
  )
  return {
    name: uniqueName,
    discountValue: action.discountValue,
    durationDays: action.durationDays,
    dedupeKey: `chat:promo:${promoSlugOf(uniqueName)}`,
    shifted: true
  }
}

function buildPromoArtifact(
  action: Extract<ParsedChatAction, { kind: 'promo' }>,
  ctx: ChatStoreContext
) {
  if (
    !hasPermission(ctx.permissions, 'promos:manage') ||
    !hasPermission(ctx.permissions, 'ai:approve_draft')
  ) {
    return { extraNote: 'Jabatanmu belum memiliki izin menyiapkan saran promo otomatis.' }
  }
  const chosen = resolveDistinctPromo(action, ctx)
  const titlePrefix = chosen.name.toLowerCase().startsWith('promo ')
    ? chosen.name
    : `Promo ${chosen.name}`
  const shiftNote = chosen.shifted
    ? 'Karena promo sebelumnya sudah ada, asisten menyiapkan alternatif baru ini.'
    : ''
  return {
    proposal: {
      id: crypto.randomUUID(),
      riskTier: 2 as const,
      actionType: 'promo_draft' as const,
      dedupeKey: chosen.dedupeKey,
      title: `${titlePrefix} diskon ${chosen.discountValue}%`,
      rationaleSummary:
        `${shiftNote} Disiapkan dari obrolan untuk ${ctx.workspaceName}. Berlaku ${chosen.durationDays} hari setelah kamu setujui.`.trim(),
      maskedEvidenceRefs: ['chat'],
      estimatedImpactIdr: 0,
      proposedPayload: {
        name: chosen.name,
        promoType: 'percentage',
        discountValue: chosen.discountValue,
        durationDays: chosen.durationDays
      },
      targetEntityType: 'promo' as const,
      targetEntityId: null,
      expectedTargetVersion: null
    }
  }
}

function buildWorkflowSuggestion(
  action: Extract<ParsedChatAction, { kind: 'workflow' }>,
  permissions: ChatStoreContext['permissions']
) {
  if (!hasPermission(permissions, 'ai:approve_draft')) {
    return { extraNote: 'Jabatanmu belum memiliki izin membuat pengingat otomatis.' }
  }
  const mode = action.executionMode ?? 'auto'
  const description = `${WORKFLOW_EXECUTION_MODE_LABELS[mode]}: ${
    action.description.trim() ||
    `${WORKFLOW_ACTION_LABELS[action.actionType]} (${WORKFLOW_TRIGGER_LABELS[action.triggerType]}).`
  }`
  return {
    suggestedWorkflow: {
      name: redactFreeTextPii(action.name).slice(0, 80),
      description: redactFreeTextPii(description).slice(0, 240),
      triggerType: action.triggerType,
      actionType: action.actionType,
      actionConfig: {
        outputChannel: 'notification' as const,
        notificationSeverity: 'info' as const,
        executionMode: mode
      },
      ...(action.triggerType === 'custom_schedule'
        ? {
            condition: {
              scheduleTime: action.scheduleTime ?? '08:00',
              daysOfWeek: [0, 1, 2, 3, 4, 5, 6]
            }
          }
        : {})
    },
    extraNote: `Draf otomasi "${action.name}" (${action.scheduleTime ? `pukul ${action.scheduleTime}` : WORKFLOW_TRIGGER_LABELS[action.triggerType]}) siap diaktifkan. Klik tombol Aktifkan Pengingat di bawah jika sudah sesuai.`
  }
}

export function buildChatActionArtifacts(
  action: ParsedChatAction | null,
  ctx: ChatStoreContext,
  grounding: ChatGrounding
): {
  proposal?: GeneratedProposalDraft & { id: string }
  suggestedWorkflow?: {
    name: string
    description: string
    triggerType: ChatWorkflowTriggerValue
    actionType: ChatWorkflowActionValue
    condition?: { scheduleTime: string; daysOfWeek: number[] }
    actionConfig?: WorkflowActionConfig
  }
  extraNote?: string
  replyOverride?: string
} {
  if (!action) return {}
  if (action.kind === 'promo') {
    return buildPromoArtifact(action, ctx)
  }
  if (action.kind === 'starter_seed') {
    if (
      !hasPermission(ctx.permissions, 'products:manage') ||
      !hasPermission(ctx.permissions, 'ai:approve_draft')
    ) {
      return { extraNote: 'Jabatanmu belum memiliki izin menyiapkan rekomendasi menu dan bahan.' }
    }
    const existing = {
      products: ctx.products,
      supplierNames: ctx.supplierNames,
      categoryCount: 0,
      recipeCount: 0,
      salesDaysCount: 0,
      customerCount: 0
    }
    const gaps = assessStoreDataGaps(existing)
    const draft = buildStarterSeedProposalDraft({
      businessType: ctx.businessType,
      businessTypeLabel: ctx.businessTypeLabel,
      existing,
      gaps: {
        ...gaps,
        needsStarterSeed: true,
        missingMenus: true,
        missingMaterials: true,
        missingSuppliers: true
      }
    })
    if (!draft) {
      return { extraNote: `Data contoh untuk ${ctx.businessLabel} sudah tersedia di tokomu.` }
    }
    return { proposal: { ...draft, id: crypto.randomUUID() } }
  }
  if (action.kind === 'workflow') return buildWorkflowSuggestion(action, ctx.permissions)
  if (action.kind === 'recommend_suppliers') {
    return buildSupplierRecommendationArtifact(action, ctx, grounding)
  }
  if (action.kind === 'create_menu') {
    return buildMenuCreateArtifact(action, ctx, grounding)
  }
  if (action.kind === 'catalog_batch') {
    return buildCatalogBatchArtifact(action, ctx)
  }
  if (action.kind === 'adjust_stock') {
    return buildStockAdjustArtifact(action, ctx)
  }
  if (action.kind === 'change_price') {
    return buildPriceChangeArtifact(action, ctx)
  }
  if (action.kind === 'create_purchase_order') {
    return buildPurchaseOrderArtifact(action, ctx)
  }
  if (action.kind === 'create_role') {
    return buildRoleCreateArtifact(action, ctx)
  }
  if (action.kind === 'create_products') {
    return buildProductsCreateArtifact(action, ctx)
  }
  if (action.kind === 'create_customers') {
    return buildCustomersCreateArtifact(action, ctx)
  }
  if (action.kind === 'create_cashflow') {
    return buildCashflowCreateArtifact(action, ctx)
  }
  if (action.kind === 'create_calendar_event') {
    return buildCalendarEventCreateArtifact(action, ctx)
  }
  return { extraNote: `Harga acuan memakai format ${formatIdr(0)}.` }
}
