import 'server-only'
import { BadRequestError, ForbiddenError, UnauthorizedError } from '@/server/api/errors'
import { requireDb } from '@/server/api/module-helpers'
import { createBetterAuth } from '@/server/auth/better-auth'
import { isUserBanned, sendPasswordChangedNotice } from '@/server/auth/better-auth-hooks'
import { hashPassword, verifyPassword } from '@/server/auth/password'
import { getCacheStore } from '@/server/cache'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AppDatabase } from '@/server/db/client'
import { getServerEnv } from '@/server/env'
import { getLogger } from '@/server/logging/logger'
import { USER_ROLES, type UserRole } from '@/shared/enums'
import {
  parseExtraPermissionsJson,
  parseRolePermissionsJson,
  resolveEffectivePermissions
} from '@/shared/permissions'
import {
  completeFirstPasswordBatch,
  findActiveMembershipWithRole,
  findCredentialAccountByUserId,
  findUserWorkspaces,
  switchSessionWorkspaceBatch
} from './auth.repository'
import { recordSessionActivity } from './auth-sessions.service'
import type {
  AuthActor,
  AuthMeResult,
  FirstPasswordInput,
  SwitchWorkspaceInput,
  WorkspaceAccessContext
} from './auth.types'

type BetterAuthSessionUser = {
  id: string
  name: string
  email: string
  emailVerified: boolean
  role?: string | null
  mustChangePassword?: boolean | null
  provisionedBy?: string | null
  banned?: boolean | null
  banExpires?: Date | string | null
  deletedAt?: Date | string | null
}

type BetterAuthSessionRecord = {
  id: string
  token: string
  expiresAt: Date | string
  activeWorkspaceId?: string | null
  lastActiveAt?: Date | string | null
}

type MembershipWithRoleRow = NonNullable<Awaited<ReturnType<typeof findActiveMembershipWithRole>>>

function normalizeUserRole(raw: string | null | undefined): UserRole {
  return USER_ROLES.includes(raw as UserRole) ? (raw as UserRole) : 'user'
}

function toWorkspaceAccessContext(row: MembershipWithRoleRow): WorkspaceAccessContext {
  return {
    workspaceId: row.workspaceId,
    workspaceName: row.workspaceName,
    workspaceSlug: row.workspaceSlug,
    workspaceLogoUrl: row.workspaceLogoUrl,
    workspaceStatus: row.workspaceStatus,
    memberId: row.memberId,
    roleId: row.roleId,
    roleSlug: row.roleSlug,
    roleName: row.roleName,
    systemKey: row.systemKey,
    effectivePermissions: resolveEffectivePermissions({
      systemKey: row.systemKey,
      rolePermissions: parseRolePermissionsJson(row.permissionsJson),
      overrides: parseExtraPermissionsJson(row.extraPermissionsJson)
    }),
    maxPoAmountIdr: row.maxPoAmountIdr,
    maxDiscountPercent: row.maxDiscountPercent
  }
}

export async function forwardBetterAuthRequest(
  request: Request,
  bindings: RuntimeBindings
): Promise<Response> {
  const auth = createBetterAuth({ bindings })
  const response = await auth.handler(request)
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: new Headers(response.headers)
  })
}

export async function forwardBetterAuthJson(
  request: Request,
  body: Record<string, unknown>,
  bindings: RuntimeBindings
): Promise<Response> {
  return forwardBetterAuthRequest(
    new Request(request.url, {
      method: request.method,
      headers: request.headers,
      body: JSON.stringify(body)
    }),
    bindings
  )
}

async function resolveWorkspaceAccess(params: {
  db: AppDatabase
  bindings: RuntimeBindings
  userId: string
  workspaceId: string
}): Promise<WorkspaceAccessContext | null> {
  const env = getServerEnv(params.bindings)
  const cache = getCacheStore(params.bindings.CACHE_KV, params.bindings)
  const namespace = `rbac:${params.workspaceId}`
  let cacheKey: string | null = null

  try {
    const version = await cache.getVersion(namespace)
    cacheKey = `rbac:v${version}:${params.workspaceId}:${params.userId}`
    const cached = await cache.get<WorkspaceAccessContext>(cacheKey)
    if (cached) {
      return cached
    }
  } catch (error) {
    getLogger().warn({ err: error, workspaceId: params.workspaceId }, 'Gagal membaca cache RBAC')
  }

  const row = await findActiveMembershipWithRole(params.db, params.userId, params.workspaceId)
  if (!row || !row.memberIsActive) {
    return null
  }

  const access = toWorkspaceAccessContext(row)

  if (cacheKey) {
    try {
      await cache.set(cacheKey, access, env.CACHE_DEFAULT_TTL_SECONDS)
    } catch (error) {
      getLogger().warn({ err: error, workspaceId: params.workspaceId }, 'Gagal menulis cache RBAC')
    }
  }

  return access
}

export async function resolveActorFromHeaders(
  headers: Headers,
  bindings: RuntimeBindings
): Promise<AuthActor | null> {
  const auth = createBetterAuth({ bindings })
  const sessionResult = await auth.api.getSession({ headers })
  if (!sessionResult?.user || !sessionResult?.session) {
    return null
  }

  const sessionUser = sessionResult.user as unknown as BetterAuthSessionUser
  const sessionData = sessionResult.session as unknown as BetterAuthSessionRecord
  if (sessionUser.deletedAt !== null && sessionUser.deletedAt !== undefined) {
    return null
  }
  if (isUserBanned(sessionUser)) {
    throw new ForbiddenError('Akun sedang diblokir sementara', 'USER_BANNED')
  }

  await recordSessionActivity(bindings, sessionData)

  const activeWorkspaceId = sessionData.activeWorkspaceId ?? null
  const db = requireDb(bindings)
  const workspace = activeWorkspaceId
    ? await resolveWorkspaceAccess({
        db,
        bindings,
        userId: sessionUser.id,
        workspaceId: activeWorkspaceId
      })
    : null

  return {
    userId: sessionUser.id,
    name: sessionUser.name,
    email: sessionUser.email,
    emailVerified: Boolean(sessionUser.emailVerified),
    role: normalizeUserRole(sessionUser.role),
    mustChangePassword: Boolean(sessionUser.mustChangePassword),
    provisionedBy: sessionUser.provisionedBy ?? null,
    sessionId: sessionData.id,
    sessionToken: sessionData.token,
    sessionExpiresAt: new Date(sessionData.expiresAt).toISOString(),
    activeWorkspaceId,
    workspace
  }
}

export async function getCurrentActorContext(
  actor: AuthActor,
  bindings: RuntimeBindings
): Promise<AuthMeResult> {
  const db = requireDb(bindings)
  const workspaces = await findUserWorkspaces(db, actor.userId)
  return {
    user: {
      id: actor.userId,
      name: actor.name,
      email: actor.email,
      emailVerified: actor.emailVerified,
      role: actor.role,
      mustChangePassword: actor.mustChangePassword,
      provisionedBy: actor.provisionedBy
    },
    session: {
      id: actor.sessionId,
      activeWorkspaceId: actor.activeWorkspaceId,
      expiresAt: actor.sessionExpiresAt
    },
    activeWorkspace: actor.workspace,
    workspaces
  }
}

export async function switchActiveWorkspace(
  actor: AuthActor,
  input: SwitchWorkspaceInput,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<WorkspaceAccessContext> {
  const db = requireDb(bindings)
  const row = await findActiveMembershipWithRole(db, actor.userId, input.workspaceId)
  if (!row || !row.memberIsActive) {
    throw new ForbiddenError('Kamu bukan anggota aktif di toko ini', 'WORKSPACE_ACCESS_DENIED')
  }
  if (row.workspaceStatus !== 'active') {
    throw new ForbiddenError('Toko sedang dinonaktifkan oleh administrator', 'WORKSPACE_SUSPENDED')
  }

  await switchSessionWorkspaceBatch(db, {
    sessionId: actor.sessionId,
    userId: actor.userId,
    workspaceId: input.workspaceId,
    actorRole: row.roleSlug,
    requestId
  })

  return toWorkspaceAccessContext(row)
}

export async function completeFirstPasswordChange(
  actor: AuthActor,
  input: FirstPasswordInput,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<{ updated: true }> {
  if (!actor.mustChangePassword) {
    throw new BadRequestError(
      'Kata sandi awal sudah diperbarui; gunakan fitur ubah kata sandi biasa',
      'FIRST_PASSWORD_ALREADY_COMPLETED'
    )
  }
  if (input.currentPassword === input.newPassword) {
    throw new BadRequestError(
      'Kata sandi baru harus berbeda dari kata sandi sementara',
      'SAME_PASSWORD_NOT_ALLOWED'
    )
  }

  const db = requireDb(bindings)
  const credentialAccount = await findCredentialAccountByUserId(db, actor.userId)
  if (!credentialAccount?.password) {
    throw new UnauthorizedError('Kredensial akun tidak ditemukan')
  }

  const isMatch = await verifyPassword({
    hash: credentialAccount.password,
    password: input.currentPassword
  })
  if (!isMatch) {
    throw new BadRequestError('Kata sandi sementara tidak sesuai', 'INVALID_CURRENT_PASSWORD')
  }

  const newPasswordHash = await hashPassword(input.newPassword)
  await completeFirstPasswordBatch(db, {
    accountId: credentialAccount.id,
    userId: actor.userId,
    sessionId: actor.sessionId,
    activeWorkspaceId: actor.activeWorkspaceId,
    actorRole: actor.workspace?.roleSlug ?? actor.role,
    newPasswordHash,
    requestId
  })
  const notice = { email: actor.email, name: actor.name, source: 'first_login' as const, bindings }
  await sendPasswordChangedNotice(notice)
  return { updated: true }
}
