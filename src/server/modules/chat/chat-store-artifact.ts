import 'server-only'
import { redactFreeTextPii } from '@/server/modules/hitl/hitl-pii-redactor'
import type { GeneratedProposalDraft } from '@/server/modules/hitl/hitl.types'
import { findOpenShiftForActor } from '@/server/modules/pos/pos-shift-queries'
import { formatIdr } from '@/shared/format'
import { optionGroupFormSchema } from '@/shared/menu-options'
import { hasPermission } from '@/shared/permissions'
import {
  STORE_OPERATION_LABELS,
  STORE_OPERATION_PERMISSIONS,
  type StoreOperation
} from '@/shared/store-operation'
import type { ParsedChatAction } from './chat-action-schema'
import { findStoreTargets, type StoreLookup, type StoreTarget } from './chat-store-targets'

type StoreAction = Extract<ParsedChatAction, { kind: 'operate' }>

type StoreArtifact = {
  proposal?: GeneratedProposalDraft & { id: string }
  extraNote?: string
}

type Row = { label: string; value: string }

type Draft = { params: Record<string, unknown>; rows: Row[]; subject: string; targetId?: string }

const CREATE_OPERATIONS: readonly StoreOperation[] = [
  'shift_open',
  'category_create',
  'option_group_create'
]

function cleanName(value: string | undefined): string {
  return redactFreeTextPii(value ?? '').trim()
}

async function buildOpenShiftDraft(
  action: StoreAction,
  lookup: StoreLookup
): Promise<Draft | string> {
  if (await findOpenShiftForActor(lookup.db, lookup.workspaceId, lookup.userId)) {
    return 'Kamu masih punya shift yang terbuka.'
  }
  const openingCashIdr = action.openingCashIdr ?? 0
  return {
    params: { openingCashIdr },
    rows: [{ label: 'Modal awal laci', value: formatIdr(openingCashIdr) }],
    subject: formatIdr(openingCashIdr)
  }
}

function buildCategoryDraft(action: StoreAction): Draft | string {
  const name = cleanName(action.name)
  if (!name) return 'Sebutkan nama kategorinya.'
  return {
    params: { name, itemType: action.itemType ?? 'finished_good' },
    rows: [{ label: 'Kategori', value: name }],
    subject: name
  }
}

function buildOptionGroupDraft(action: StoreAction): Draft | string {
  const options = (action.options ?? []).map((option) => ({
    name: cleanName(option.name),
    priceDeltaIdr: option.priceDeltaIdr,
    ingredientId: null,
    ingredientQty: null,
    isActive: true
  }))
  const parsed = optionGroupFormSchema.safeParse({
    name: cleanName(action.name),
    minSelect: action.minSelect ?? 0,
    maxSelect: action.maxSelect ?? 1,
    options
  })
  if (!parsed.success) return parsed.error.issues[0]?.message ?? 'Grup opsi belum lengkap.'
  return {
    params: { group: parsed.data },
    rows: parsed.data.options.map((option) => ({
      label: option.name,
      value: `+${formatIdr(option.priceDeltaIdr)}`
    })),
    subject: parsed.data.name
  }
}

function describeTarget(action: StoreAction, target: StoreTarget): Draft | string {
  const rows: Row[] = [{ label: STORE_OPERATION_LABELS[action.operation], value: target.label }]
  const params: Record<string, unknown> = {}
  if (action.operation === 'category_rename') {
    const name = cleanName(action.name)
    if (!name) return 'Sebutkan nama baru kategorinya.'
    params.name = name
    rows.push({ label: 'Nama baru', value: name })
  }
  if (action.operation === 'shift_close') {
    const actualCashIdr = action.actualCashIdr ?? null
    params.actualCashIdr = actualCashIdr
    const counted = actualCashIdr === null ? 'Belum dihitung' : formatIdr(actualCashIdr)
    rows.push({ label: 'Uang fisik', value: counted })
  }
  return { params, rows, subject: target.label, targetId: target.id }
}

async function buildDraft(action: StoreAction, lookup: StoreLookup): Promise<Draft | string> {
  if (action.operation === 'shift_open') return buildOpenShiftDraft(action, lookup)
  if (action.operation === 'category_create') return buildCategoryDraft(action)
  if (action.operation === 'option_group_create') return buildOptionGroupDraft(action)
  const query = action.target?.trim() ?? ''
  if (!query && action.operation !== 'shift_close') return 'Sebutkan data yang dimaksud.'
  const matches = await findStoreTargets(lookup, action.operation, query)
  const [match] = matches
  if (!match) {
    return `Tidak ada data yang cocok untuk ${STORE_OPERATION_LABELS[action.operation]}.`
  }
  if (matches.length > 1) {
    const list = matches.map((item) => item.label).join(', ')
    return `Ada lebih dari satu yang cocok: ${list}. Sebutkan yang mana.`
  }
  return describeTarget(action, match)
}

export async function buildStoreOperationArtifact(
  action: StoreAction,
  lookup: StoreLookup
): Promise<StoreArtifact> {
  const title = STORE_OPERATION_LABELS[action.operation]
  if (
    !hasPermission(lookup.permissions, STORE_OPERATION_PERMISSIONS[action.operation]) ||
    !hasPermission(lookup.permissions, 'ai:approve_draft')
  ) {
    return { extraNote: `Jabatanmu belum memiliki izin untuk ${title.toLowerCase()}.` }
  }
  const draft = await buildDraft(action, lookup)
  if (typeof draft === 'string') return { extraNote: draft }
  const isCreate = CREATE_OPERATIONS.includes(action.operation)
  const subjectKey = isCreate ? JSON.stringify(draft.params) : draft.targetId
  return {
    proposal: {
      id: crypto.randomUUID(),
      riskTier: 2,
      actionType: 'store_operation_apply',
      dedupeKey: `chat:store:${action.operation}:${subjectKey}`,
      title: `${title}: ${draft.subject}`.slice(0, 120),
      rationaleSummary: `${title} baru dijalankan setelah kamu menekan Setujui.`,
      maskedEvidenceRefs: ['chat'],
      estimatedImpactIdr: 0,
      proposedPayload: {
        operation: action.operation,
        targetId: draft.targetId,
        label: draft.subject,
        ...draft.params,
        rows: draft.rows
      },
      targetEntityType: 'workspace',
      targetEntityId: null,
      expectedTargetVersion: null
    }
  }
}
