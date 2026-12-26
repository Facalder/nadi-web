import 'server-only'
import { z } from 'zod'
import { redactFreeTextPii } from '@/server/modules/hitl/hitl-pii-redactor'
import type { GeneratedProposalDraft } from '@/server/modules/hitl/hitl.types'
import { formatIdr } from '@/shared/format'
import { hasPermission } from '@/shared/permissions'
import { STARTER_SKU_RE } from '@/shared/starter-seed-schemas'
import type { ChatStoreContext } from './chat-context'
import type { ParsedChatAction } from './chat-intent'

type ArtifactResult = {
  proposal?: GeneratedProposalDraft & { id: string }
  extraNote?: string
}

const optionalEmailSchema = z.string().trim().email().max(120)

function toSlug(raw: string, maxLen = 40): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, maxLen)
}

function normalizeSku(rawSku: string | undefined, name: string, index: number): string {
  const cleaned = (rawSku ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 32)
  if (STARTER_SKU_RE.test(cleaned)) return cleaned
  const prefix = name
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 12)
  return `${prefix || 'PRD'}-${String(index + 1).padStart(2, '0')}`
}

export function buildRoleCreateArtifact(
  action: Extract<ParsedChatAction, { kind: 'create_role' }>,
  ctx: ChatStoreContext
): ArtifactResult {
  if (
    !hasPermission(ctx.permissions, 'roles:manage') ||
    !hasPermission(ctx.permissions, 'ai:approve_draft')
  ) {
    return { extraNote: 'Jabatanmu belum memiliki izin membuat jabatan baru otomatis.' }
  }
  const actorPerms = new Set(ctx.permissions)
  const allowedPerms = Array.from(new Set(action.permissions)).filter((p) => actorPerms.has(p))
  if (allowedPerms.length === 0) {
    return { extraNote: 'Hak akses yang diminta melebihi wewenang jabatanmu saat ini.' }
  }
  const cleanName = redactFreeTextPii(action.name).trim().slice(0, 60)
  return {
    proposal: {
      id: crypto.randomUUID(),
      riskTier: 2,
      actionType: 'role_create',
      dedupeKey: `chat:role:${toSlug(cleanName) || 'custom'}`,
      title: `Buat jabatan baru: ${cleanName}`,
      rationaleSummary: `Disiapkan dari obrolan untuk ${ctx.workspaceName} dengan ${allowedPerms.length} hak akses. Klik Setujui untuk menyimpan jabatan ini.`,
      maskedEvidenceRefs: ['chat'],
      estimatedImpactIdr: 0,
      proposedPayload: {
        name: cleanName,
        ...(action.description?.trim()
          ? { description: redactFreeTextPii(action.description).trim().slice(0, 240) }
          : {}),
        permissions: allowedPerms,
        ...(action.maxPoAmountIdr !== undefined ? { maxPoAmountIdr: action.maxPoAmountIdr } : {}),
        ...(action.maxDiscountPercent !== undefined
          ? { maxDiscountPercent: action.maxDiscountPercent }
          : {})
      },
      targetEntityType: 'workspace',
      targetEntityId: null,
      expectedTargetVersion: null
    }
  }
}

export function buildProductsCreateArtifact(
  action: Extract<ParsedChatAction, { kind: 'create_products' }>,
  ctx: ChatStoreContext
): ArtifactResult {
  if (
    !hasPermission(ctx.permissions, 'products:manage') ||
    !hasPermission(ctx.permissions, 'ai:approve_draft')
  ) {
    return { extraNote: 'Jabatanmu belum memiliki izin menambah menu atau bahan baku.' }
  }
  const existingNames = new Set(ctx.products.map((p) => p.name.trim().toLowerCase()))
  const seen = new Set<string>()
  const normalized = action.products
    .map((item, idx) => ({
      sku: normalizeSku(item.sku, item.name, idx),
      name: redactFreeTextPii(item.name).trim().slice(0, 100),
      category: redactFreeTextPii(item.category).trim().slice(0, 60) || 'Menu',
      itemType: item.itemType,
      unit: item.unit,
      requiresKitchen: item.requiresKitchen,
      sellPriceIdr: item.itemType === 'raw_material' ? 0 : item.sellPriceIdr,
      costPriceIdr: item.costPriceIdr,
      stockQty: item.stockQty,
      minStockThreshold: item.minStockThreshold
    }))
    .filter((item) => {
      const key = item.name.toLowerCase()
      if (item.name.length < 2 || existingNames.has(key) || seen.has(key)) return false
      seen.add(key)
      return true
    })

  if (normalized.length === 0) {
    return { extraNote: 'Menu atau bahan baku tersebut sudah tercatat di tokomu.' }
  }
  const skipped = action.products
    .map((item) => item.name.trim())
    .filter((name) => existingNames.has(name.toLowerCase()))

  const title =
    action.title?.trim() || `Tambah ${normalized.length} produk baru untuk ${ctx.workspaceName}`
  const slug = normalized
    .map((p) => toSlug(p.name, 16))
    .sort()
    .join('-')
    .slice(0, 48)
  return {
    ...(skipped.length > 0
      ? { extraNote: `Dilewati karena sudah ada: ${skipped.join(', ')}.` }
      : {}),
    proposal: {
      id: crypto.randomUUID(),
      riskTier: 2,
      actionType: 'starter_data_seed',
      dedupeKey: `chat:products:${slug || 'new'}`,
      title: redactFreeTextPii(title).slice(0, 120),
      rationaleSummary: `Disiapkan dari obrolan (${normalized.map((p) => p.name).join(', ')}). Klik Setujui untuk langsung menambahkan ke katalog tokomu.`,
      maskedEvidenceRefs: ['chat'],
      estimatedImpactIdr: 0,
      proposedPayload: {
        businessLabel: ctx.businessLabel,
        products: normalized,
        recipes: [],
        suppliers: []
      },
      targetEntityType: 'workspace',
      targetEntityId: null,
      expectedTargetVersion: null
    }
  }
}

export function buildCustomersCreateArtifact(
  action: Extract<ParsedChatAction, { kind: 'create_customers' }>,
  ctx: ChatStoreContext
): ArtifactResult {
  if (
    !hasPermission(ctx.permissions, 'customers:manage') ||
    !hasPermission(ctx.permissions, 'ai:approve_draft')
  ) {
    return { extraNote: 'Jabatanmu belum memiliki izin mencatat pelanggan baru.' }
  }
  const list = action.customers.map((c) => {
    const emailCheck = c.email ? optionalEmailSchema.safeParse(c.email) : null
    return {
      fullName: c.fullName.trim().slice(0, 100),
      ...(c.phone?.trim() ? { phone: c.phone.trim().slice(0, 30) } : {}),
      ...(emailCheck?.success ? { email: emailCheck.data } : {}),
      ...(c.address?.trim() ? { address: c.address.trim().slice(0, 240) } : {}),
      segmentTag: c.segmentTag
    }
  })
  const title = action.title?.trim() || `Catat ${list.length} pelanggan baru`
  const slug = list
    .map((c) => toSlug(c.fullName, 16))
    .sort()
    .join('-')
    .slice(0, 48)
  return {
    proposal: {
      id: crypto.randomUUID(),
      riskTier: 2,
      actionType: 'customer_create',
      dedupeKey: `chat:customers:${slug || 'new'}`,
      title: redactFreeTextPii(title).slice(0, 120),
      rationaleSummary: `Siap mencatat ${list.length} pelanggan (${list.map((c) => c.fullName).join(', ')}). Klik Setujui untuk menyimpan ke daftar pelanggan.`,
      maskedEvidenceRefs: ['chat'],
      estimatedImpactIdr: 0,
      proposedPayload: { customers: list },
      targetEntityType: 'workspace',
      targetEntityId: null,
      expectedTargetVersion: null
    }
  }
}

export function buildCashflowCreateArtifact(
  action: Extract<ParsedChatAction, { kind: 'create_cashflow' }>,
  ctx: ChatStoreContext
): ArtifactResult {
  if (
    !hasPermission(ctx.permissions, 'cashflow:manage') ||
    !hasPermission(ctx.permissions, 'ai:approve_draft')
  ) {
    return { extraNote: 'Jabatanmu belum memiliki izin mencatat arus kas.' }
  }
  const entries = action.entries.map((e) => ({
    entryType: e.entryType,
    category: e.category,
    description: redactFreeTextPii(e.description).trim().slice(0, 240),
    amountIdr: e.amountIdr
  }))
  const totalIdr = entries.reduce((acc, item) => acc + item.amountIdr, 0)
  const title =
    action.title?.trim() || `Catat ${entries.length} transaksi arus kas (${formatIdr(totalIdr)})`
  const slug = toSlug(entries[0]?.description ?? 'kas', 32)
  return {
    proposal: {
      id: crypto.randomUUID(),
      riskTier: 2,
      actionType: 'cashflow_create',
      dedupeKey: `chat:cashflow:${slug}:${totalIdr}`,
      title: redactFreeTextPii(title).slice(0, 120),
      rationaleSummary: `Total ${formatIdr(totalIdr)} dari ${entries.length} catatan arus kas. Klik Setujui untuk menyimpan ke pembukuan.`,
      maskedEvidenceRefs: ['chat'],
      estimatedImpactIdr: totalIdr,
      proposedPayload: { entries },
      targetEntityType: 'cashflow_entry',
      targetEntityId: null,
      expectedTargetVersion: null
    }
  }
}

export function buildCalendarEventCreateArtifact(
  action: Extract<ParsedChatAction, { kind: 'create_calendar_event' }>,
  ctx: ChatStoreContext
): ArtifactResult {
  if (
    !hasPermission(ctx.permissions, 'forecast:manage') ||
    !hasPermission(ctx.permissions, 'ai:approve_draft')
  ) {
    return { extraNote: 'Jabatanmu belum memiliki izin menambah agenda kalender bisnis.' }
  }
  const cleanTitle = redactFreeTextPii(action.title).trim().slice(0, 120)
  return {
    proposal: {
      id: crypto.randomUUID(),
      riskTier: 2,
      actionType: 'calendar_event_create',
      dedupeKey: `chat:calendar:${action.eventDate}:${toSlug(cleanTitle, 24)}`,
      title: `Agenda ${action.eventDate}: ${cleanTitle}`,
      rationaleSummary: `Agenda kalender bisnis pada ${action.eventDate} siap ditambahkan untuk perkiraan penjualan.`,
      maskedEvidenceRefs: ['chat'],
      estimatedImpactIdr: 0,
      proposedPayload: {
        eventDate: action.eventDate,
        title: cleanTitle,
        eventCategory: action.eventCategory,
        isRecurringMonthly: action.isRecurringMonthly,
        ...(action.notes?.trim()
          ? { notes: redactFreeTextPii(action.notes).trim().slice(0, 240) }
          : {})
      },
      targetEntityType: 'workspace',
      targetEntityId: null,
      expectedTargetVersion: null
    }
  }
}
