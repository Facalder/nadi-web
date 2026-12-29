import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { zodValidationHook } from '@/server/api/async-handler'
import {
  getActorOrThrow,
  getBindings,
  requireAuth,
  requirePlatformRole,
  requireWorkspacePermission
} from '@/server/api/middleware/auth'
import { jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import {
  listHealingQuerySchema,
  runPlatformHealingSchema,
  runWorkspaceHealingSchema
} from '@/shared/healing-schemas'
import {
  listPlatformHealingExecutions,
  listWorkspaceHealingExecutions,
  runPlatformHealing,
  runWorkspaceHealing
} from './healing.service'

export function createAdminHealingController() {
  const app = new Hono<AppEnv>()

  app.use('*', requireAuth())
  app.use('*', requirePlatformRole('super_admin'))

  app.get(
    '/executions',
    zValidator('query', listHealingQuerySchema, zodValidationHook),
    async (c) =>
      jsonOk(c, await listPlatformHealingExecutions(getBindings(c), c.req.valid('query').limit))
  )

  app.post('/run', zValidator('json', runPlatformHealingSchema, zodValidationHook), async (c) =>
    jsonOk(
      c,
      await runPlatformHealing(getActorOrThrow(c), getBindings(c), {
        playbook: c.req.valid('json').playbook,
        trigger: 'manual'
      })
    )
  )

  return app
}

export function createWorkspaceHealingController() {
  const app = new Hono<AppEnv>()

  app.use('*', requireAuth())

  app.get(
    '/executions',
    requireWorkspacePermission('ai:read'),
    zValidator('query', listHealingQuerySchema, zodValidationHook),
    async (c) =>
      jsonOk(
        c,
        await listWorkspaceHealingExecutions(
          getActorOrThrow(c),
          getBindings(c),
          c.req.valid('query').limit
        )
      )
  )

  app.post(
    '/run',
    requireWorkspacePermission('ai:approve_draft'),
    zValidator('json', runWorkspaceHealingSchema, zodValidationHook),
    async (c) =>
      jsonOk(
        c,
        await runWorkspaceHealing(getActorOrThrow(c), getBindings(c), {
          playbook: c.req.valid('json').playbook,
          trigger: 'manual'
        })
      )
  )

  return app
}
