import 'server-only'
import type { AppDatabase } from '@/server/db/client'
import { redactFreeTextPii } from '@/server/modules/hitl/hitl-pii-redactor'
import type { GeneratedProposalDraft } from '@/server/modules/hitl/hitl.types'
import { listMembersCursor } from '@/server/modules/members/members.repository'
import { listRolesWithCounts } from '@/server/modules/roles/roles.repository'
import { ACCESS_OPERATION_LABELS, ACCESS_OPERATION_PERMISSIONS } from '@/shared/access-operation'
import { formatIdr, PERMISSION_LABELS } from '@/shared/format'
import { hasPermission, type Permission } from '@/shared/permissions'
import { findVoidableTransactions } from './chat-access.repository'
import type { ParsedChatAction } from './chat-action-schema'

type AccessAction = Extract<ParsedChatAction, { kind: 'manage_access' }>

export type AccessLookup = {
  db: AppDatabase
  workspaceId: string
  permissions: readonly Permission[]
}

type AccessArtifact = {
  proposal?: GeneratedProposalDraft & { id: string }
  extraNote?: string
}

type Row = { label: string; value: string }

type Draft = { targetId: string; subject: string; params: Record<string, unknown>; rows: Row[] }

type Target = { id: string; label: string }

function pickOne(matches: Target[], noun: string): Target | string {
  const [match] = matches
  if (!match) return `Tidak menemukan ${noun} yang cocok.`
  if (matches.length > 1) {
    const list = matches.map((item) => item.label).join(', ')
    return `Ada lebih dari satu ${noun} yang cocok: ${list}. Sebutkan yang mana.`
  }
  return match
}

async function findRole({ db, workspaceId }: AccessLookup, name: string) {
  const roles = await listRolesWithCounts(db, workspaceId)
  const key = name.trim().toLowerCase()
  const exact = roles.filter((role) => role.name.toLowerCase() === key)
  const found = exact.length > 0 ? exact : roles.filter((r) => r.name.toLowerCase().includes(key))
  return pickOne(
    found.map((role) => ({ id: role.id, label: role.name })),
    'jabatan'
  )
}

async function findMember({ db, workspaceId }: AccessLookup, target: string) {
  const members = await listMembersCursor(db, {
    workspaceId,
    likePattern: `%${target.replace(/[%_\\]/g, '')}%`,
    limit: 5
  })
  return pickOne(
    members.map((member) => ({ id: member.id, label: member.name })),
    'karyawan'
  )
}

async function buildMemberDraft(
  action: AccessAction,
  lookup: AccessLookup
): Promise<Draft | string> {
  const member = await findMember(lookup, action.target)
  if (typeof member === 'string') return member
  const rows: Row[] = [{ label: 'Karyawan', value: member.label }]
  const params: Record<string, unknown> = {}
  if (action.operation === 'member_update') {
    if (action.roleName) {
      const role = await findRole(lookup, action.roleName)
      if (typeof role === 'string') return role
      params.roleId = role.id
      rows.push({ label: 'Jabatan baru', value: role.label })
    }
    if (action.jobTitle) {
      params.jobTitle = redactFreeTextPii(action.jobTitle)
      rows.push({ label: 'Sebutan kerja', value: String(params.jobTitle) })
    }
    if (rows.length === 1) return 'Sebutkan jabatan atau sebutan kerja barunya.'
  }
  return { targetId: member.id, subject: member.label, params, rows }
}

function describeRoleChanges(action: AccessAction) {
  const rows: Row[] = []
  const params: Record<string, unknown> = {}
  if (action.name) {
    params.name = redactFreeTextPii(action.name)
    rows.push({ label: 'Nama baru', value: String(params.name) })
  }
  const lists = [
    ['addPermissions', 'Izin ditambah'],
    ['removePermissions', 'Izin dicabut']
  ] as const
  for (const [key, label] of lists) {
    const list = action[key] ?? []
    if (list.length === 0) continue
    params[key] = list
    rows.push({ label, value: list.map((item) => PERMISSION_LABELS[item]).join(', ') })
  }
  if (action.maxPoAmountIdr !== undefined) {
    params.maxPoAmountIdr = action.maxPoAmountIdr
    rows.push({ label: 'Batas belanja', value: formatIdr(action.maxPoAmountIdr) })
  }
  if (action.maxDiscountPercent !== undefined) {
    params.maxDiscountPercent = action.maxDiscountPercent
    rows.push({ label: 'Batas diskon', value: `${action.maxDiscountPercent}%` })
  }
  return { params, rows }
}

async function buildRoleDraft(action: AccessAction, lookup: AccessLookup): Promise<Draft | string> {
  const role = await findRole(lookup, action.target)
  if (typeof role === 'string') return role
  const changes =
    action.operation === 'role_update' ? describeRoleChanges(action) : { params: {}, rows: [] }
  if (action.operation === 'role_update' && changes.rows.length === 0) {
    return 'Sebutkan apa yang mau diubah dari jabatan itu.'
  }
  return {
    targetId: role.id,
    subject: role.label,
    params: changes.params,
    rows: [{ label: 'Jabatan', value: role.label }, ...changes.rows]
  }
}

async function buildVoidDraft(action: AccessAction, lookup: AccessLookup): Promise<Draft | string> {
  if (!action.reason) return 'Sebutkan alasan pembatalannya.'
  const transactions = await findVoidableTransactions(lookup.db, lookup.workspaceId, action.target)
  const match = pickOne(
    transactions.map((tx) => ({
      id: tx.id,
      label: `${tx.receiptNo} antrean ${tx.queueNumber ?? '-'} ${formatIdr(tx.totalIdr)}`
    })),
    'transaksi'
  )
  if (typeof match === 'string') return match
  const reason = redactFreeTextPii(action.reason)
  return {
    targetId: match.id,
    subject: match.label,
    params: { reason },
    rows: [
      { label: 'Transaksi', value: match.label },
      { label: 'Alasan', value: reason }
    ]
  }
}

function selectBuilder(operation: AccessAction['operation']) {
  if (operation.startsWith('member_')) return buildMemberDraft
  return operation.startsWith('role_') ? buildRoleDraft : buildVoidDraft
}

export async function buildAccessArtifact(
  action: AccessAction,
  lookup: AccessLookup
): Promise<AccessArtifact> {
  const title = ACCESS_OPERATION_LABELS[action.operation]
  if (
    !hasPermission(lookup.permissions, ACCESS_OPERATION_PERMISSIONS[action.operation]) ||
    !hasPermission(lookup.permissions, 'ai:approve_draft')
  ) {
    return { extraNote: `Jabatanmu belum memiliki izin untuk ${title.toLowerCase()}.` }
  }
  const draft = await selectBuilder(action.operation)(action, lookup)
  if (typeof draft === 'string') return { extraNote: draft }
  return {
    proposal: {
      id: crypto.randomUUID(),
      riskTier: 2,
      actionType: 'access_operation_apply',
      dedupeKey: `chat:access:${action.operation}:${draft.targetId}:${JSON.stringify(draft.params)}`,
      title: `${title}: ${draft.subject}`.slice(0, 120),
      rationaleSummary: `${title} baru dijalankan setelah kamu menekan Setujui.`,
      maskedEvidenceRefs: ['chat'],
      estimatedImpactIdr: 0,
      proposedPayload: {
        operation: action.operation,
        targetId: draft.targetId,
        ...draft.params,
        rows: draft.rows
      },
      targetEntityType: 'workspace',
      targetEntityId: null,
      expectedTargetVersion: null
    }
  }
}
