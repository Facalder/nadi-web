import 'server-only'
import type { Context, MiddlewareHandler } from 'hono'
import { ForbiddenError, UnauthorizedError } from '@/server/api/errors'
import type { AppEnv } from '@/server/api/types'
import { resolveActorFromHeaders } from '@/server/modules/auth/auth.service'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { UserRole } from '@/shared/enums'
import { hasPermission, type Permission } from '@/shared/permissions'

export function getBindings(c: Context<AppEnv>): RuntimeBindings {
  return c.get('bindings') ?? c.env ?? {}
}

function createWaitUntil(c: Context<AppEnv>): (promise: Promise<unknown>) => void {
  return (promise) => {
    try {
      c.executionCtx.waitUntil(promise)
    } catch {
      void promise
    }
  }
}

async function ensureAuthenticatedActor(
  c: Context<AppEnv>,
  allowMustChangePassword = false
): Promise<AuthActor> {
  let actor = c.get('actor')
  if (!actor) {
    const timings = c.get('timings') ?? {}
    c.set('timings', timings)
    actor = await resolveActorFromHeaders(c.req.raw.headers, getBindings(c), {
      waitUntil: createWaitUntil(c),
      timings
    })
    c.set('actor', actor)
  }
  if (!actor) {
    throw new UnauthorizedError('Sesi tidak ditemukan atau sudah berakhir')
  }
  if (actor.mustChangePassword && !allowMustChangePassword) {
    throw new ForbiddenError(
      'Kamu wajib mengganti kata sandi sementara sebelum mengakses fitur ini',
      'PASSWORD_CHANGE_REQUIRED'
    )
  }
  return actor
}

function assertActiveWorkspace(actor: AuthActor) {
  if (!actor.workspace) {
    throw new ForbiddenError(
      'Toko aktif belum dipilih atau aksesmu telah dicabut',
      'WORKSPACE_REQUIRED'
    )
  }
  if (actor.workspace.workspaceStatus !== 'active') {
    throw new ForbiddenError(
      'Toko sedang dinonaktifkan sementara oleh administrator',
      'WORKSPACE_SUSPENDED'
    )
  }
  return actor.workspace
}

export function getActorOrThrow(c: Context<AppEnv>): AuthActor {
  const actor = c.get('actor')
  if (!actor) {
    throw new UnauthorizedError('Sesi tidak ditemukan atau sudah berakhir')
  }
  return actor
}

export function requireAuth(options?: {
  allowMustChangePassword?: boolean
}): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    await ensureAuthenticatedActor(c, options?.allowMustChangePassword ?? false)
    await next()
  }
}

export function requireVerifiedEmail(): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const actor = await ensureAuthenticatedActor(c)
    if (!actor.emailVerified) {
      throw new ForbiddenError(
        'Aktifkan emailmu terlebih dahulu sebelum melakukan tindakan ini',
        'EMAIL_VERIFICATION_REQUIRED'
      )
    }
    await next()
  }
}

export function requirePlatformRole(role: UserRole): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const actor = await ensureAuthenticatedActor(c)
    if (actor.role !== role) {
      throw new ForbiddenError('Akses administrator platform diperlukan')
    }
    await next()
  }
}

export function requireWorkspaceAccess(): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const actor = await ensureAuthenticatedActor(c)
    assertActiveWorkspace(actor)
    await next()
  }
}

export function requireWorkspacePermission(permission: Permission): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const actor = await ensureAuthenticatedActor(c)
    const workspace = assertActiveWorkspace(actor)
    if (!hasPermission(workspace.effectivePermissions, permission)) {
      throw new ForbiddenError('Kamu tidak memiliki izin untuk melakukan tindakan ini')
    }
    await next()
  }
}

export function requireAnyWorkspacePermission(
  permissions: readonly Permission[]
): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const actor = await ensureAuthenticatedActor(c)
    const workspace = assertActiveWorkspace(actor)
    if (!permissions.some((perm) => hasPermission(workspace.effectivePermissions, perm))) {
      throw new ForbiddenError('Kamu tidak memiliki izin untuk melakukan tindakan ini')
    }
    await next()
  }
}
