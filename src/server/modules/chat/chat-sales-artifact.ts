import 'server-only'
import { and, eq, isNull } from 'drizzle-orm'
import { AppError } from '@/server/api/errors'
import type { AppDatabase } from '@/server/db/client'
import { products } from '@/server/db/schema'
import { redactFreeTextPii } from '@/server/modules/hitl/hitl-pii-redactor'
import type { GeneratedProposalDraft } from '@/server/modules/hitl/hitl.types'
import { buildCheckoutPlan } from '@/server/modules/pos/pos-checkout-plan'
import { loadCheckoutOptionGroups } from '@/server/modules/pos/pos-option-queries'
import { loadCheckoutContext } from '@/server/modules/pos/pos-queries'
import { formatIdr, PAYMENT_METHOD_LABELS } from '@/shared/format'
import { hasPermission, type Permission } from '@/shared/permissions'
import type { ParsedChatAction } from './chat-action-schema'

type SalesAction = Extract<ParsedChatAction, { kind: 'sales_order' }>

type SalesLookup = { db: AppDatabase; workspaceId: string; permissions: readonly Permission[] }

type SalesArtifact = {
  proposal?: GeneratedProposalDraft & { id: string }
  extraNote?: string
}

type Line = { productId: string; qty: number; note: string | null }

async function resolveLines(action: SalesAction, { db, workspaceId }: SalesLookup) {
  const rows = await db
    .select({ id: products.id, name: products.name, itemType: products.itemType })
    .from(products)
    .where(
      and(
        eq(products.workspaceId, workspaceId),
        eq(products.isActive, true),
        isNull(products.archivedAt),
        isNull(products.deletedAt)
      )
    )
    .limit(500)
  const sellable = rows.filter((row) => row.itemType !== 'raw_material')
  const lines: Line[] = []
  for (const item of action.items) {
    const key = item.productName.toLowerCase()
    const exact = sellable.filter((row) => row.name.toLowerCase() === key)
    const found =
      exact.length > 0 ? exact : sellable.filter((row) => row.name.toLowerCase().includes(key))
    if (found.length !== 1) {
      return found.length === 0
        ? `Menu "${item.productName}" tidak ditemukan.`
        : `Sebutkan menu yang mana: ${found.map((row) => row.name).join(', ')}.`
    }
    const note = item.note ? redactFreeTextPii(item.note) : null
    lines.push({ productId: found[0]!.id, qty: item.qty, note })
  }
  return lines
}

async function priceLines(action: SalesAction, lines: Line[], { db, workspaceId }: SalesLookup) {
  const productIds = [...new Set(lines.map((line) => line.productId))]
  const [context, optionGroups] = await Promise.all([
    loadCheckoutContext(db, { workspaceId, productIds }),
    loadCheckoutOptionGroups(db, workspaceId, productIds)
  ])
  return buildCheckoutPlan({
    ctx: { ...context, optionGroups },
    lines,
    orderType: action.orderType,
    amountPaidIdr: Number.MAX_SAFE_INTEGER,
    now: new Date()
  })
}

export async function buildSalesArtifact(
  action: SalesAction,
  lookup: SalesLookup
): Promise<SalesArtifact> {
  const { permissions } = lookup
  if (
    !hasPermission(permissions, 'pos:transact') ||
    !hasPermission(permissions, 'ai:approve_draft')
  ) {
    return { extraNote: 'Jabatanmu belum memiliki izin mencatat pesanan.' }
  }
  if (!action.paymentMethod) {
    return { extraNote: 'Sebutkan cara bayarnya: tunai, QRIS, transfer, atau kartu.' }
  }
  const lines = await resolveLines(action, lookup)
  if (typeof lines === 'string') return { extraNote: lines }
  let plan
  try {
    plan = await priceLines(action, lines, lookup)
  } catch (error) {
    if (error instanceof AppError) return { extraNote: error.message }
    throw error
  }
  const customerName = action.customerName ? redactFreeTextPii(action.customerName) : undefined
  const count = lines.reduce((sum, line) => sum + line.qty, 0)
  const rows = [
    ...plan.items.map((item) => ({
      label: `${item.qty}x ${item.productNameSnapshot}`,
      value: formatIdr(item.lineTotalIdr)
    })),
    { label: 'Total', value: formatIdr(plan.totalIdr) },
    { label: 'Pembayaran', value: PAYMENT_METHOD_LABELS[action.paymentMethod] },
    { label: 'Masuk dapur', value: plan.requiresKitchen ? 'Ya' : 'Tidak, menu ini siap jual' }
  ]
  const payload = {
    items: lines,
    orderType: action.orderType,
    tableLabel: action.tableLabel,
    customerName,
    paymentMethod: action.paymentMethod,
    totalIdr: plan.totalIdr,
    rows
  }
  return {
    proposal: {
      id: crypto.randomUUID(),
      riskTier: 2,
      actionType: 'sales_order_apply',
      dedupeKey: `chat:sales:${JSON.stringify([lines, action.orderType, action.tableLabel])}`,
      title: `Catat pesanan ${count} porsi`,
      rationaleSummary: `Total ${formatIdr(plan.totalIdr)}. Pesanan dicatat di kasir setelah kamu setujui.`,
      maskedEvidenceRefs: ['chat'],
      estimatedImpactIdr: plan.totalIdr,
      proposedPayload: payload,
      targetEntityType: 'workspace',
      targetEntityId: null,
      expectedTargetVersion: null
    }
  }
}
