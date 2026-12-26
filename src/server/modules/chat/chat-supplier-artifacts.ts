import 'server-only'
import { z } from 'zod'
import type { LlmWebSearchResult } from '@/server/llm/types'
import { redactFreeTextPii } from '@/server/modules/hitl/hitl-pii-redactor'
import type { GeneratedProposalDraft } from '@/server/modules/hitl/hitl.types'
import { hasPermission } from '@/shared/permissions'
import type { ParsedChatAction } from './chat-action-schema'
import type { ChatStoreContext } from './chat-context'

const optionalEmailSchema = z.string().trim().email().max(120)

export type ChatGrounding = {
  userText: string
  sources: readonly LlmWebSearchResult[]
  modelSearched: boolean
}

type SupplierAction = Extract<ParsedChatAction, { kind: 'recommend_suppliers' }>

const normalize = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
const digits = (value: string) => value.replace(/\D/g, '')

export function verifySupplier(
  supplier: SupplierAction['suppliers'][number],
  grounding: ChatGrounding
) {
  const name = normalize(supplier.name)
  const source = grounding.sources.find((item) =>
    normalize(`${item.title} ${item.snippet}`).includes(name)
  )
  const fromUser = normalize(grounding.userText).includes(name)
  if (!source && !fromUser && !grounding.modelSearched) return null
  const evidence = [
    grounding.userText,
    source ? `${source.title} ${source.snippet} ${source.url}` : ''
  ].join(' ')
  const phone = supplier.phone?.trim()
  const email = supplier.email ? optionalEmailSchema.safeParse(supplier.email) : null
  const contactName = supplier.contactName?.trim()
  const provenance = source
    ? `Sumber: ${source.url}`
    : fromUser
      ? ''
      : 'Dari pencarian web model, belum diverifikasi.'
  const notes = [redactFreeTextPii(supplier.notes ?? '').trim(), provenance]
    .filter(Boolean)
    .join(' ')
    .slice(0, 240)
  return {
    name: redactFreeTextPii(supplier.name).trim().slice(0, 100),
    ...(contactName && normalize(evidence).includes(normalize(contactName))
      ? { contactName: contactName.slice(0, 80) }
      : {}),
    ...(phone && digits(phone).length >= 6 && digits(evidence).includes(digits(phone))
      ? { phone: phone.slice(0, 30) }
      : {}),
    ...(email?.success && evidence.toLowerCase().includes(email.data.toLowerCase())
      ? { email: email.data }
      : {}),
    leadTimeDays: supplier.leadTimeDays,
    ...(notes ? { notes } : {})
  }
}

export function buildSupplierRecommendationArtifact(
  action: SupplierAction,
  ctx: ChatStoreContext,
  grounding: ChatGrounding
): { proposal?: GeneratedProposalDraft & { id: string }; extraNote?: string } {
  if (
    !hasPermission(ctx.permissions, 'suppliers:manage') ||
    !hasPermission(ctx.permissions, 'ai:approve_draft')
  ) {
    return { extraNote: 'Jabatanmu belum memiliki izin menyimpan rekomendasi pemasok otomatis.' }
  }
  const verified = action.suppliers.flatMap((item) => verifySupplier(item, grounding) ?? [])
  if (verified.length === 0) {
    return {
      extraNote:
        'Saya tidak menemukan pemasok itu di hasil pencarian, jadi tidak saya sarankan untuk disimpan. Kalau kamu sudah punya nama dan kontaknya, tulis di sini.'
    }
  }
  const existing = new Set(ctx.supplierNames.map((name) => name.trim().toLowerCase()))
  const seen = new Set<string>()
  const suppliers = verified.filter((item) => {
    const key = item.name.toLowerCase()
    if (item.name.length < 2 || existing.has(key) || seen.has(key)) return false
    seen.add(key)
    return true
  })
  if (suppliers.length === 0) {
    return { extraNote: 'Pemasok yang direkomendasikan sudah terdaftar di tokomu.' }
  }

  const slug = suppliers
    .map((item) => normalize(item.name).replace(/ /g, '-'))
    .sort()
    .join('-')
    .slice(0, 48)
  const searched = grounding.sources.length > 0 || grounding.modelSearched
  const title =
    action.title?.trim() ||
    `Simpan ${suppliers.length} rekomendasi pemasok untuk ${ctx.workspaceName}`

  return {
    proposal: {
      id: crypto.randomUUID(),
      riskTier: 2,
      actionType: 'starter_data_seed',
      dedupeKey: `chat:suppliers:${slug || 'recommended'}`,
      title: redactFreeTextPii(title).slice(0, 120),
      rationaleSummary: `Disiapkan dari ${searched ? 'pencarian web' : 'obrolan'} (${suppliers.map((item) => item.name).join(', ')}). Klik Setujui untuk menyimpannya ke daftar pemasok tokomu.`,
      maskedEvidenceRefs: searched ? ['chat', 'web_search'] : ['chat'],
      estimatedImpactIdr: 0,
      proposedPayload: {
        businessLabel: ctx.businessLabel,
        products: [],
        recipes: [],
        suppliers
      },
      targetEntityType: 'workspace',
      targetEntityId: null,
      expectedTargetVersion: null
    }
  }
}
