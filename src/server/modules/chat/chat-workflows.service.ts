import 'server-only'
import { ConflictError, NotFoundError } from '@/server/api/errors'
import { requireActiveWorkspace, requireDb } from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import { getServerEnv } from '@/server/env'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import { redactFreeTextPii } from '@/server/modules/hitl/hitl-pii-redactor'
import { isWorkspaceKillSwitchActive } from './chat.repository'
import type {
  ChatWorkflowDto,
  CreateWorkflowInput,
  UpdateWorkflowInput,
  WorkflowRunResultDto
} from './chat.types'
import {
  executeWorkflowNow,
  parseWorkflowActionConfig,
  parseWorkflowCondition
} from './chat-workflow-runner'
import { assertWorkflowPermissions } from './chat-workflow-permissions'
import {
  countWorkspaceWorkflows,
  findWorkspaceWorkflow,
  insertWorkflowBatch,
  listWorkspaceWorkflows,
  softDeleteWorkflowBatch,
  updateWorkflowBatch
} from './chat-workflows.repository'

function mapWorkflow(row: {
  id: string
  name: string
  description: string
  triggerType: ChatWorkflowDto['triggerType']
  conditionJson: string
  actionType: ChatWorkflowDto['actionType']
  actionConfigJson: string
  isActive: boolean
  lastRunAt: Date | null
  createdAt: Date
}): ChatWorkflowDto {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    triggerType: row.triggerType,
    condition: parseWorkflowCondition(row.conditionJson),
    actionType: row.actionType,
    actionConfig: parseWorkflowActionConfig(row.actionConfigJson),
    isActive: row.isActive,
    lastRunAt: row.lastRunAt ? row.lastRunAt.toISOString() : null,
    createdAt: row.createdAt.toISOString()
  }
}

export async function listWorkflows(
  actor: AuthActor,
  bindings: RuntimeBindings
): Promise<ChatWorkflowDto[]> {
  const workspace = requireActiveWorkspace(actor)
  const rows = await listWorkspaceWorkflows(requireDb(bindings), workspace.workspaceId)
  return rows.map(mapWorkflow)
}

export async function createWorkflow(
  actor: AuthActor,
  input: CreateWorkflowInput,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<ChatWorkflowDto> {
  const workspace = requireActiveWorkspace(actor)
  assertWorkflowPermissions(
    workspace.effectivePermissions,
    input.triggerType,
    input.actionType,
    input.actionConfig?.secondaryActionType
  )
  const db = requireDb(bindings)
  if (await isWorkspaceKillSwitchActive(db, workspace.workspaceId)) {
    throw new ConflictError(
      'Asisten sedang dijeda sementara; pengingat otomatis tidak dapat dibuat',
      'KILL_SWITCH_ACTIVE'
    )
  }
  const maxWorkflows = getServerEnv(bindings).AI_MAX_WORKFLOWS_PER_WORKSPACE
  const currentTotal = await countWorkspaceWorkflows(db, workspace.workspaceId)
  if (currentTotal >= maxWorkflows) {
    throw new ConflictError(
      `Batas maksimum ${maxWorkflows} pengingat otomatis per toko sudah tercapai`,
      'WORKFLOW_LIMIT_REACHED'
    )
  }
  const now = new Date()
  const id = crypto.randomUUID()
  const name = redactFreeTextPii(input.name.trim()).slice(0, 80)
  const description = redactFreeTextPii(input.description.trim()).slice(0, 240)
  const condition = input.condition ?? {}
  const actionConfig = input.actionConfig ?? {
    outputChannel: 'notification' as const,
    notificationSeverity: 'info' as const
  }
  await insertWorkflowBatch(db, {
    id,
    workspaceId: workspace.workspaceId,
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    name,
    description,
    triggerType: input.triggerType,
    conditionJson: JSON.stringify(condition),
    actionType: input.actionType,
    actionConfigJson: JSON.stringify(actionConfig),
    requestId,
    now
  })
  return {
    id,
    name,
    description,
    triggerType: input.triggerType,
    condition,
    actionType: input.actionType,
    actionConfig,
    isActive: true,
    lastRunAt: null,
    createdAt: now.toISOString()
  }
}

export async function updateWorkflow(
  actor: AuthActor,
  id: string,
  input: UpdateWorkflowInput,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<ChatWorkflowDto> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  if (input.isActive === true && (await isWorkspaceKillSwitchActive(db, workspace.workspaceId))) {
    throw new ConflictError(
      'Asisten sedang dijeda sementara; pengingat otomatis tidak dapat diaktifkan',
      'KILL_SWITCH_ACTIVE'
    )
  }
  const existing = await findWorkspaceWorkflow(db, workspace.workspaceId, id)
  if (!existing) {
    throw new NotFoundError('Pengingat otomatis tidak ditemukan')
  }
  assertWorkflowPermissions(
    workspace.effectivePermissions,
    existing.triggerType,
    existing.actionType,
    parseWorkflowActionConfig(existing.actionConfigJson).secondaryActionType
  )
  const nextPatch = {
    name:
      input.name !== undefined ? redactFreeTextPii(input.name.trim()).slice(0, 80) : existing.name,
    description:
      input.description !== undefined
        ? redactFreeTextPii(input.description.trim()).slice(0, 240)
        : existing.description,
    triggerType: input.triggerType ?? existing.triggerType,
    conditionJson:
      input.condition !== undefined ? JSON.stringify(input.condition) : existing.conditionJson,
    actionType: input.actionType ?? existing.actionType,
    actionConfigJson:
      input.actionConfig !== undefined
        ? JSON.stringify(input.actionConfig)
        : existing.actionConfigJson,
    isActive: input.isActive ?? existing.isActive
  }
  const isToggleOnly =
    input.isActive !== undefined &&
    input.name === undefined &&
    input.description === undefined &&
    input.triggerType === undefined &&
    input.actionType === undefined &&
    input.condition === undefined &&
    input.actionConfig === undefined

  assertWorkflowPermissions(
    workspace.effectivePermissions,
    nextPatch.triggerType,
    nextPatch.actionType,
    parseWorkflowActionConfig(nextPatch.actionConfigJson).secondaryActionType
  )

  await updateWorkflowBatch(db, {
    workspaceId: workspace.workspaceId,
    id,
    patch: nextPatch,
    diffJson: JSON.stringify({ before: { isActive: existing.isActive }, after: nextPatch }),
    auditAction: isToggleOnly ? 'ai_workflow.toggled' : 'ai_workflow.updated',
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    requestId,
    now: new Date()
  })
  return mapWorkflow({ ...existing, ...nextPatch })
}

export async function runWorkflowNow(
  actor: AuthActor,
  id: string,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<WorkflowRunResultDto> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  if (await isWorkspaceKillSwitchActive(db, workspace.workspaceId)) {
    throw new ConflictError(
      'Asisten sedang dijeda sementara; pengingat otomatis tidak dapat dijalankan',
      'KILL_SWITCH_ACTIVE'
    )
  }
  const existing = await findWorkspaceWorkflow(db, workspace.workspaceId, id)
  if (!existing) {
    throw new NotFoundError('Pengingat otomatis tidak ditemukan')
  }
  assertWorkflowPermissions(
    workspace.effectivePermissions,
    existing.triggerType,
    existing.actionType,
    parseWorkflowActionConfig(existing.actionConfigJson).secondaryActionType
  )
  const result = await executeWorkflowNow({
    db,
    bindings,
    workspaceId: workspace.workspaceId,
    workflow: existing,
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    roleName: workspace.roleName,
    permissions: workspace.effectivePermissions,
    requestId,
    now: new Date()
  })
  return result
}

export async function deleteWorkflow(
  actor: AuthActor,
  id: string,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<{ deleted: true; id: string }> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const existing = await findWorkspaceWorkflow(db, workspace.workspaceId, id)
  if (!existing) {
    throw new NotFoundError('Alur kerja tidak ditemukan')
  }
  await softDeleteWorkflowBatch(db, {
    workspaceId: workspace.workspaceId,
    id,
    displayName: existing.name,
    snapshotJson: JSON.stringify(existing),
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    requestId,
    now: new Date()
  })
  return { deleted: true, id }
}
