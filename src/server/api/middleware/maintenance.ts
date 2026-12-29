import 'server-only'
import type { Context, MiddlewareHandler } from 'hono'
import { AppError } from '@/server/api/errors'
import { resolveActorFromHeaders } from '@/server/modules/auth/auth.service'
import { getEffectivePlatformControls } from '@/server/modules/platform/platform.service'
import { API_ROUTES } from '@/shared/routes'
import type { AppEnv } from '../types'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

function isMaintenanceExemptPath(path: string): boolean {
  if (path === `/api/v1${API_ROUTES.HEALTH}`) return true
  if (path.startsWith(`/api/v1${API_ROUTES.PLATFORM}`)) return true
  if (path.startsWith(`/api/v1${API_ROUTES.TELEMETRY}`)) return true
  if (path.startsWith(`/api/v1${API_ROUTES.AUTH}`)) return true
  if (path.startsWith(`/api/v1${API_ROUTES.ADMIN}`)) return true
  if (path.startsWith(`/api/v1${API_ROUTES.INTERNAL}`)) return true
  return false
}

async function isSuperAdminActor(c: Context<AppEnv>): Promise<boolean> {
  let actor = c.get('actor')
  if (!actor && c.req.header('cookie')) {
    try {
      actor = await resolveActorFromHeaders(c.req.raw.headers, c.get('bindings') ?? c.env ?? {})
      c.set('actor', actor)
    } catch {
      actor = null
    }
  }
  return actor?.role === 'super_admin'
}

export function maintenanceMiddleware(): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    if (isMaintenanceExemptPath(c.req.path)) {
      await next()
      return
    }

    const controls = await getEffectivePlatformControls(c.get('bindings') ?? c.env ?? {})
    if (controls.maintenanceMode === 'normal') {
      await next()
      return
    }

    if (controls.maintenanceMode === 'read_only' && SAFE_METHODS.has(c.req.method)) {
      await next()
      return
    }

    if (await isSuperAdminActor(c)) {
      await next()
      return
    }

    c.header('Retry-After', '30')
    if (controls.maintenanceMode === 'read_only') {
      throw new AppError({
        statusCode: 503,
        code: 'MAINTENANCE_READ_ONLY',
        message:
          'Sistem sedang dalam mode hanya baca untuk pemeliharaan sementara. Perubahan belum bisa disimpan.'
      })
    }

    throw new AppError({
      statusCode: 503,
      code: 'MAINTENANCE_MODE',
      message:
        controls.maintenanceMessage ||
        'Layanan sedang dalam pemeliharaan terjadwal. Coba lagi beberapa saat lagi.'
    })
  }
}
