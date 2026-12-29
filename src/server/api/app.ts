import 'server-only'
import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { requestId } from 'hono/request-id'
import { BadRequestError } from '@/server/api/errors'
import { csrfProtectionMiddleware } from '@/server/api/middleware/csrf'
import { globalErrorHandler } from '@/server/api/middleware/error-handler'
import { maintenanceMiddleware } from '@/server/api/middleware/maintenance'
import { apiRateLimitMiddleware } from '@/server/api/middleware/rate-limit'
import { requestLoggerMiddleware } from '@/server/api/middleware/request-logger'
import { securityHeadersMiddleware } from '@/server/api/middleware/security-headers'
import { jsonFail } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { getRuntimeBindings } from '@/server/cloudflare/context'
import { createAdminController } from '@/server/modules/admin/admin.controller'
import {
  createAdminAuditController,
  createAdminUsersController
} from '@/server/modules/admin/admin-people.controller'
import { createAuthController } from '@/server/modules/auth/auth.controller'
import { createBroadcastsController } from '@/server/modules/broadcasts/broadcasts.controller'
import { createCatalogController } from '@/server/modules/catalog/catalog.controller'
import { createChatController } from '@/server/modules/chat/chat.controller'
import { createCustomersController } from '@/server/modules/customers/customers.controller'
import { createDashboardController } from '@/server/modules/dashboard/dashboard.controller'
import { createForecastController } from '@/server/modules/forecast/forecast.controller'
import { createGovernanceController } from '@/server/modules/governance/governance.controller'
import {
  createAdminHealingController,
  createWorkspaceHealingController
} from '@/server/modules/healing/healing.controller'
import { createHealthController } from '@/server/modules/health/health.controller'
import { createCronController } from '@/server/modules/hitl/hitl-cron.controller'
import { createHitlController } from '@/server/modules/hitl/hitl.controller'
import { createImportsController } from '@/server/modules/imports/imports.controller'
import { createMediaController } from '@/server/modules/media/media.controller'
import { createMembersController } from '@/server/modules/members/members.controller'
import { createMonitoringController } from '@/server/modules/monitoring/monitoring.controller'
import { createNotificationsController } from '@/server/modules/notifications/notifications.controller'
import { createPlatformController } from '@/server/modules/platform/platform.controller'
import { createTelemetryController } from '@/server/modules/platform/platform-telemetry.controller'
import { createPosController } from '@/server/modules/pos/pos.controller'
import { createPulseController } from '@/server/modules/pulse/pulse.controller'
import { createRolesController } from '@/server/modules/roles/roles.controller'
import { createSearchController } from '@/server/modules/search/search.controller'
import { createTrashController } from '@/server/modules/trash/trash.controller'
import { createWorkspaceController } from '@/server/modules/workspace/workspace.controller'
import { getServerEnv } from '@/server/env'
import { APP_CONSTANTS } from '@/shared/constants'
import { getPublicEnv, mbToBytes } from '@/shared/env'
import { API_ROUTES } from '@/shared/routes'

export function createApiApp() {
  const app = new Hono<AppEnv>().basePath('/api/v1')

  app.use('*', requestId({ headerName: APP_CONSTANTS.REQUEST_ID_HEADER }))
  app.use('*', async (c, next) => {
    const runtimeBindings = await getRuntimeBindings()
    c.set('bindings', {
      ...runtimeBindings,
      ...(c.env ?? {})
    })
    c.set('actor', null)
    await next()
  })
  app.use('*', securityHeadersMiddleware())
  app.use('*', requestLoggerMiddleware())
  app.use('*', async (c, next) => {
    const isBodilessDelete =
      c.req.method === 'DELETE' &&
      !c.req.header('content-length') &&
      !c.req.header('transfer-encoding')
    if (isBodilessDelete) {
      await next()
      return
    }
    const isUploadPath =
      c.req.path === `/api/v1${API_ROUTES.IMPORTS}/upload` ||
      c.req.path === `/api/v1${API_ROUTES.CATALOG}/products/image` ||
      c.req.path === `/api/v1${API_ROUTES.MEDIA}/upload`
    if (isUploadPath) {
      const publicEnv = getPublicEnv()
      const maxUploadMb = Math.max(
        publicEnv.NEXT_PUBLIC_MAX_IMPORT_FILE_MB,
        publicEnv.NEXT_PUBLIC_MAX_DOCUMENT_UPLOAD_MB,
        publicEnv.NEXT_PUBLIC_MAX_IMAGE_UPLOAD_MB
      )
      return bodyLimit({
        maxSize: mbToBytes(maxUploadMb) + 256 * 1024,
        onError: () => {
          throw new BadRequestError(
            `Ukuran berkas unggahan melebihi batas ${maxUploadMb} MB`,
            'PAYLOAD_TOO_LARGE'
          )
        }
      })(c, next)
    }
    const maxMutationKb = getServerEnv(c.get('bindings') ?? c.env).API_MAX_MUTATION_BODY_KB
    return bodyLimit({
      maxSize: maxMutationKb * 1024,
      onError: () => {
        throw new BadRequestError(
          `Ukuran data melebihi batas ${maxMutationKb} KiB`,
          'PAYLOAD_TOO_LARGE'
        )
      }
    })(c, next)
  })
  app.use('*', csrfProtectionMiddleware())
  app.use('*', apiRateLimitMiddleware())
  app.use('*', maintenanceMiddleware())

  app.onError(globalErrorHandler)
  app.notFound((c) =>
    jsonFail(c, {
      status: 404,
      code: 'ROUTE_NOT_FOUND',
      message: 'Endpoint API tidak ditemukan'
    })
  )

  return app
    .route(API_ROUTES.HEALTH, createHealthController())
    .route(API_ROUTES.PULSE, createPulseController())
    .route(API_ROUTES.AUTH, createAuthController())
    .route(API_ROUTES.DASHBOARD, createDashboardController())
    .route(API_ROUTES.WORKSPACES, createWorkspaceController())
    .route(API_ROUTES.ROLES, createRolesController())
    .route(API_ROUTES.MEMBERS, createMembersController())
    .route(API_ROUTES.GOVERNANCE, createGovernanceController())
    .route(API_ROUTES.TRASH, createTrashController())
    .route(API_ROUTES.MEDIA, createMediaController())
    .route(API_ROUTES.NOTIFICATIONS, createNotificationsController())
    .route(API_ROUTES.CATALOG, createCatalogController())
    .route(API_ROUTES.CUSTOMERS, createCustomersController())
    .route(API_ROUTES.POS, createPosController())
    .route(API_ROUTES.IMPORTS, createImportsController())
    .route(API_ROUTES.FORECAST, createForecastController())
    .route(API_ROUTES.HITL, createHitlController())
    .route(API_ROUTES.CHAT, createChatController())
    .route(API_ROUTES.SEARCH, createSearchController())
    .route(API_ROUTES.ADMIN_BROADCASTS, createBroadcastsController())
    .route(API_ROUTES.ADMIN_HEALING, createAdminHealingController())
    .route(API_ROUTES.ADMIN_MONITORING, createMonitoringController())
    .route(API_ROUTES.ADMIN_USERS, createAdminUsersController())
    .route(API_ROUTES.ADMIN_AUDIT, createAdminAuditController())
    .route(API_ROUTES.ADMIN, createAdminController())
    .route(API_ROUTES.HEALING, createWorkspaceHealingController())
    .route(API_ROUTES.PLATFORM, createPlatformController())
    .route(API_ROUTES.TELEMETRY, createTelemetryController())
    .route(API_ROUTES.INTERNAL, createCronController())
}

const app = createApiApp()

export type AppType = typeof app
export default app
