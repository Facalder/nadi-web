import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { streamSSE } from 'hono/streaming'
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
  getActorStreamVersion,
  getNotificationVersion,
  listActorNotifications,
  markActorNotificationRead,
  markAllActorNotificationsRead,
  updateActorNotificationPreferences
} from './notifications.service'

const STREAM_POLL_MS = 2500
const STREAM_MAX_TICKS = 10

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

  router.get('/stream', async (c) => {
    const actor = getActorOrThrow(c)
    const bindings = getBindings(c)
    const initial = await getActorStreamVersion(actor, bindings)

    return streamSSE(c, async (stream) => {
      let currentVersion = initial.version
      if (stream.aborted) return
      await stream.writeSSE({
        event: 'sync',
        id: currentVersion,
        data: JSON.stringify({ version: currentVersion })
      })

      for (let tick = 0; tick < STREAM_MAX_TICKS; tick += 1) {
        if (stream.aborted) break
        await stream.sleep(STREAM_POLL_MS)
        if (stream.aborted) break
        const nextVersion = await getNotificationVersion(
          initial.workspaceId,
          bindings,
          initial.userId
        )
        if (stream.aborted) break
        if (nextVersion !== currentVersion) {
          currentVersion = nextVersion
          await stream.writeSSE({
            event: 'update',
            id: currentVersion,
            data: JSON.stringify({ version: currentVersion })
          })
        } else {
          await stream.writeSSE({
            event: 'ping',
            data: JSON.stringify({ ts: Date.now() })
          })
        }
      }
    })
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
