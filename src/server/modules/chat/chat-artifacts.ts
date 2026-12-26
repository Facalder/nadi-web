import 'server-only'
import { z } from 'zod'
import { redactFreeTextPii } from '@/server/modules/hitl/hitl-pii-redactor'
import {
  assessStoreDataGaps,
  buildStarterSeedProposalDraft
} from '@/server/modules/hitl/hitl-starter-recommendations'
import type { GeneratedProposalDraft } from '@/server/modules/hitl/hitl.types'
import {
  WORKFLOW_ACTION_LABELS,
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

const optionalEmailSchema = z.string().trim().email().max(120)

function buildSupplierRecommendationArtifact(
  action: Extract<ParsedChatAction, { kind: 'recommend_suppliers' }>,
  ctx: ChatStoreContext
): { proposal?: GeneratedProposalDraft & { id: string }; extraNote?: string } {
  if (
    !hasPermission(ctx.permissions, 'suppliers:manage') ||
    !hasPermission(ctx.permissions, 'ai:approve_draft')
  ) {
    return { extraNote: 'Jabatanmu belum memiliki izin menyimpan rekomendasi pemasok otomatis.' }
  }
  const existing = new Set(ctx.supplierNames.map((name) => name.trim().toLowerCase()))
  const seen = new Set<string>()
  const uniqueSuppliers = action.suppliers
    .map((sup) => {
      const cleanName = redactFreeTextPii(sup.name).trim().slice(0, 100)
      const emailCheck = sup.email ? optionalEmailSchema.safeParse(sup.email) : null
      return {
        name: cleanName,
        ...(sup.contactName?.trim() ? { contactName: sup.contactName.trim().slice(0, 80) } : {}),
        ...(sup.phone?.trim() ? { phone: sup.phone.trim().slice(0, 30) } : {}),
        ...(emailCheck?.success ? { email: emailCheck.data } : {}),
        leadTimeDays: sup.leadTimeDays,
        ...(sup.notes?.trim() ? { notes: redactFreeTextPii(sup.notes).trim().slice(0, 240) } : {})
      }
    })
    .filter((sup) => {
      const key = sup.name.toLowerCase()
      if (sup.name.length < 2 || existing.has(key) || seen.has(key)) return false
      seen.add(key)
      return true
    })

  if (uniqueSuppliers.length === 0) {
    return { extraNote: 'Pemasok yang direkomendasikan sudah terdaftar di tokomu.' }
  }

  const slug = uniqueSuppliers
    .map((sup) => sup.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'))
    .sort()
    .join('-')
    .slice(0, 48)
  const title =
    action.title?.trim() ||
    `Simpan ${uniqueSuppliers.length} rekomendasi pemasok untuk ${ctx.workspaceName}`

  return {
    proposal: {
      id: crypto.randomUUID(),
      riskTier: 2,
      actionType: 'starter_data_seed',
      dedupeKey: `chat:suppliers:${slug || 'recommended'}`,
      title: redactFreeTextPii(title).slice(0, 120),
      rationaleSummary: `Disiapkan dari pencarian asisten (${uniqueSuppliers.map((sup) => sup.name).join(', ')}). Klik Setujui untuk langsung menyimpan ke daftar pemasok tokomu.`,
      maskedEvidenceRefs: ['chat', 'web_search'],
      estimatedImpactIdr: 0,
      proposedPayload: {
        businessLabel: ctx.businessLabel,
        products: [],
        recipes: [],
        suppliers: uniqueSuppliers
      },
      targetEntityType: 'workspace',
      targetEntityId: null,
      expectedTargetVersion: null
    }
  }
}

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

export function buildChatActionArtifacts(
  action: ParsedChatAction | null,
  ctx: ChatStoreContext
): {
  proposal?: GeneratedProposalDraft & { id: string }
  suggestedWorkflow?: {
    name: string
    description: string
    triggerType: ChatWorkflowTriggerValue
    actionType: ChatWorkflowActionValue
  }
  extraNote?: string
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
  if (action.kind === 'workflow') {
    if (!hasPermission(ctx.permissions, 'ai:approve_draft')) {
      return { extraNote: 'Jabatanmu belum memiliki izin membuat pengingat otomatis.' }
    }
    const description =
      action.description.trim() ||
      `${WORKFLOW_ACTION_LABELS[action.actionType]} secara otomatis (${WORKFLOW_TRIGGER_LABELS[action.triggerType]}).`
    return {
      suggestedWorkflow: {
        name: redactFreeTextPii(action.name).slice(0, 80),
        description: redactFreeTextPii(description).slice(0, 240),
        triggerType: action.triggerType,
        actionType: action.actionType
      },
      extraNote: `Draf pengingat "${action.name}" (${WORKFLOW_TRIGGER_LABELS[action.triggerType]}) siap diaktifkan. Klik tombol Aktifkan Pengingat di bawah jika sudah sesuai.`
    }
  }
  if (action.kind === 'recommend_suppliers') {
    return buildSupplierRecommendationArtifact(action, ctx)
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
