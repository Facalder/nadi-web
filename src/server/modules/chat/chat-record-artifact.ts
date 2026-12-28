import 'server-only'
import type { AppDatabase } from '@/server/db/client'
import { redactFreeTextPii } from '@/server/modules/hitl/hitl-pii-redactor'
import type { GeneratedProposalDraft } from '@/server/modules/hitl/hitl.types'
import { hasPermission } from '@/shared/permissions'
import {
  RECORD_CHANGE_FIELD_LABELS,
  RECORD_CHANGE_FIELDS,
  RECORD_CHANGE_LABELS,
  RECORD_CHANGE_PERMISSIONS,
  type RecordChangeEntity
} from '@/shared/record-change'
import type { ParsedChatAction } from './chat-action-schema'
import type { ChatStoreContext } from './chat-context'
import type { RecordChanges } from './chat-record-action'
import { findRecordCandidates } from './chat-record.repository'

type RecordAction = Extract<ParsedChatAction, { kind: 'change_record' }>

type RecordArtifact = {
  proposal?: GeneratedProposalDraft & { id: string }
  extraNote?: string
}

function pickAllowedChanges(entity: RecordChangeEntity, changes: RecordChanges = {}) {
  const allowed: readonly string[] = RECORD_CHANGE_FIELDS[entity]
  return Object.fromEntries(
    Object.entries(changes)
      .filter(([key, value]) => allowed.includes(key) && value !== undefined)
      .map(([key, value]) => [
        key,
        typeof value === 'string' ? redactFreeTextPii(value).trim() : value
      ])
  )
}

function describeValue(value: unknown): string {
  if (typeof value === 'boolean') return value ? 'Ya' : 'Tidak'
  return String(value)
}

export async function buildRecordChangeArtifact(
  action: RecordAction,
  ctx: ChatStoreContext,
  db: AppDatabase,
  workspaceId: string
): Promise<RecordArtifact> {
  const noun = RECORD_CHANGE_LABELS[action.entity]
  if (
    !hasPermission(ctx.permissions, RECORD_CHANGE_PERMISSIONS[action.entity]) ||
    !hasPermission(ctx.permissions, 'ai:approve_draft')
  ) {
    return { extraNote: `Jabatanmu belum memiliki izin mengubah ${noun}.` }
  }
  const isDelete = action.operation === 'delete'
  const changes = isDelete ? {} : pickAllowedChanges(action.entity, action.changes)
  if (!isDelete && Object.keys(changes).length === 0) {
    return { extraNote: `Bagian ${noun} itu belum bisa diubah lewat asisten. Ubah di halamannya.` }
  }
  const matches = await findRecordCandidates(db, workspaceId, action.entity, action.target)
  const [match] = matches
  if (!match) {
    return { extraNote: `Tidak menemukan ${noun} yang cocok dengan "${action.target}".` }
  }
  if (matches.length > 1) {
    const list = matches.map((item) => item.label).join(', ')
    return { extraNote: `Ada lebih dari satu ${noun} yang cocok: ${list}. Sebutkan yang mana.` }
  }
  const rows = Object.entries(changes).map(([key, value]) => ({
    label: RECORD_CHANGE_FIELD_LABELS[key] ?? key,
    value: describeValue(value)
  }))
  return {
    proposal: {
      id: crypto.randomUUID(),
      riskTier: 2,
      actionType: 'record_change_apply',
      dedupeKey: `chat:record:${action.operation}:${match.id}:${JSON.stringify(changes)}`,
      title: `${isDelete ? 'Hapus' : 'Ubah'} ${noun}: ${match.label}`.slice(0, 120),
      rationaleSummary: isDelete
        ? `${match.label} akan dipindahkan ke Tempat Sampah setelah kamu menekan Setujui.`
        : `Perubahan pada ${match.label} baru berlaku setelah kamu menekan Setujui.`,
      maskedEvidenceRefs: ['chat'],
      estimatedImpactIdr: 0,
      proposedPayload: {
        entity: action.entity,
        operation: action.operation,
        recordId: match.id,
        label: match.label,
        expectedUpdatedAt: match.updatedAt.getTime(),
        changes,
        rows: isDelete ? [{ label: 'Dihapus', value: match.label }] : rows
      },
      targetEntityType: 'workspace',
      targetEntityId: null,
      expectedTargetVersion: null
    }
  }
}
