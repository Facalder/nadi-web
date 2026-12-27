import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { getActorOrThrow, getBindings, requireWorkspaceAccess } from '@/server/api/middleware/auth'
import { jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { zodValidationHook } from '@/server/api/async-handler'
import {
  listNotificationsQuerySchema,
  notificationIdParamSchema,
  updateNotificationPreferencesSchema
} from '@/shared/media-notification-schemas'
import {
  getActorNotificationPreferences,
  getActorNotificationPulse,
  listActorNotifications,
  markActorNotificationRead,
  markAllActorNotificationsRead,
  updateActorNotificationPreferences
} from './notifications.service'

export function createNotificationsController() {
  const router = new Hono<AppEnv>()

  router.use('*', requireWorkspaceAccess())

  router.get(
    '/',
    zValidator('query', listNotificationsQuerySchema, zodValidationHook),
    async (c) => {
      const data = await listActorNotifications(
        getActorOrThrow(c),
        c.req.valid('query'),
        getBindings(c)
      )
      return jsonOk(c, data)
    }
  )

  router.get('/preferences', async (c) => {
    const data = await getActorNotificationPreferences(getActorOrThrow(c), getBindings(c))
    return jsonOk(c, data)
  })

  router.put(
    '/preferences',
    zValidator('json', updateNotificationPreferencesSchema, zodValidationHook),
    async (c) => {
      const data = await updateActorNotificationPreferences(
        getActorOrThrow(c),
        c.req.valid('json'),
        getBindings(c)
      )
      return jsonOk(c, data)
    }
  )

  router.get('/pulse', async (c) => {
    const data = await getActorNotificationPulse(getActorOrThrow(c), getBindings(c))
    return jsonOk(c, data)
  })

  router.patch(
    '/:id/read',
    zValidator('param', notificationIdParamSchema, zodValidationHook),
    async (c) => {
      const data = await markActorNotificationRead(
        getActorOrThrow(c),
        c.req.valid('param').id,
        getBindings(c)
      )
      return jsonOk(c, data)
    }
  )

  router.post('/read-all', async (c) => {
    const data = await markAllActorNotificationsRead(getActorOrThrow(c), getBindings(c))
    return jsonOk(c, data)
  })

  return router
}
