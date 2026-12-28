import 'server-only'
import { z } from 'zod'
import { BadRequestError, ForbiddenError, NotFoundError } from '@/server/api/errors'
import {
  removeWorkspaceMember,
  updateWorkspaceMember
} from '@/server/modules/members/members.service'
import { voidWorkspaceTransaction } from '@/server/modules/pos/pos-void.service'
import { findRoleById } from '@/server/modules/roles/roles.repository'
import { deleteWorkspaceRole, updateWorkspaceRole } from '@/server/modules/roles/roles.service'
import { ACCESS_OPERATION_PERMISSIONS, ACCESS_OPERATIONS } from '@/shared/access-operation'
import { hasPermission, parseRolePermissionsJson, permissionSchema } from '@/shared/permissions'
import type { BuildExecutionContext, ExecutionActionDraft } from './hitl-execution-ops'

const payloadSchema = z.object({
  operation: z.enum(ACCESS_OPERATIONS),
  targetId: z.string().min(1),
  roleId: z.string().uuid().optional(),
  jobTitle: z.string().trim().min(1).max(80).optional(),
  name: z.string().trim().min(2).max(60).optional(),
  addPermissions: z.array(permissionSchema).max(40).optional(),
  removePermissions: z.array(permissionSchema).max(40).optional(),
  maxPoAmountIdr: z.number().int().min(0).max(1_000_000_000).optional(),
  maxDiscountPercent: z.number().int().min(0).max(100).optional(),
  reason: z.string().trim().min(3).max(240).optional()
})

type Payload = z.infer<typeof payloadSchema>

type Runtime = NonNullable<BuildExecutionContext['runtime']>

async function updateRole(ctx: BuildExecutionContext, payload: Payload, runtime: Runtime) {
  const { actor, bindings } = runtime
  const { name, maxPoAmountIdr, maxDiscountPercent } = payload
  const added = payload.addPermissions ?? []
  const removed = payload.removePermissions ?? []
  let permissions
  if (added.length > 0 || removed.length > 0) {
    const role = await findRoleById(ctx.db, ctx.workspaceId, payload.targetId)
    if (!role) throw new NotFoundError('Jabatan tidak ditemukan di toko ini')
    const current = parseRolePermissionsJson(role.permissionsJson)
    permissions = [...new Set([...current, ...added])].filter((item) => !removed.includes(item))
    if (permissions.length === 0) throw new BadRequestError('Jabatan harus punya minimal satu izin')
  }
  await updateWorkspaceRole(
    actor,
    payload.targetId,
    { name, permissions, maxPoAmountIdr, maxDiscountPercent },
    bindings,
    ctx.requestId
  )
}

async function runMemberOperation(
  ctx: BuildExecutionContext,
  payload: Payload,
  { actor, bindings }: Runtime
) {
  if (payload.operation === 'member_remove') {
    await removeWorkspaceMember(actor, payload.targetId, bindings, ctx.requestId)
    return
  }
  const input =
    payload.operation === 'member_update'
      ? { roleId: payload.roleId, jobTitle: payload.jobTitle }
      : { isActive: payload.operation === 'member_activate' }
  await updateWorkspaceMember(actor, payload.targetId, input, bindings, ctx.requestId)
}

async function runOperation(ctx: BuildExecutionContext, payload: Payload, runtime: Runtime) {
  const { actor, bindings } = runtime
  const { targetId, operation, reason } = payload
  if (operation.startsWith('member_')) {
    await runMemberOperation(ctx, payload, runtime)
    return 'access_member'
  }
  if (operation === 'role_update') {
    await updateRole(ctx, payload, runtime)
    return 'access_role'
  }
  if (operation === 'role_delete') {
    await deleteWorkspaceRole(actor, targetId, bindings, ctx.requestId)
    return 'access_role'
  }
  if (!reason) throw new BadRequestError('Alasan pembatalan wajib diisi')
  await voidWorkspaceTransaction(actor, targetId, { reason }, bindings, ctx.requestId)
  return 'access_void'
}

export async function buildAccessOperationStatements(
  ctx: BuildExecutionContext
): Promise<ExecutionActionDraft> {
  const parsed = payloadSchema.safeParse(ctx.payload)
  if (!parsed.success) throw new BadRequestError('Isi saran akses tidak valid')
  if (ctx.isModified) {
    throw new BadRequestError('Saran ini tidak bisa diubah. Tolak lalu minta yang baru.')
  }
  const { runtime } = ctx
  const permission = ACCESS_OPERATION_PERMISSIONS[parsed.data.operation]
  if (!runtime || !hasPermission(ctx.actorPermissions ?? [], permission)) {
    throw new ForbiddenError('Jabatanmu belum memiliki izin menjalankan saran ini')
  }
  if (!runtime.actor.emailVerified) {
    throw new ForbiddenError('Verifikasi email dulu sebelum menjalankan saran ini')
  }
  const executedEntityType = await runOperation(ctx, parsed.data, runtime)
  return { statements: [], executedEntityType, executedEntityId: parsed.data.targetId }
}
