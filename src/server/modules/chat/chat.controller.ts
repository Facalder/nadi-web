import 'server-only'
import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { zodValidationHook } from '@/server/api/async-handler'
import {
  getActorOrThrow,
  getBindings,
  requireAuth,
  requireWorkspacePermission
} from '@/server/api/middleware/auth'
import { aiRateLimitMiddleware } from '@/server/api/middleware/rate-limit'
import { jsonCreated, jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import {
  chatMessageInputSchema,
  createWorkflowFormSchema,
  updateWorkflowSchema
} from '@/shared/chat-schemas'
import { APP_CONSTANTS } from '@/shared/constants'
import {
  createWorkflow,
  deleteWorkflow,
  getThreadMessages,
  listChatThreads,
  listWorkflows,
  runWorkflowNow,
  sendChatMessage,
  updateWorkflow
} from './chat.service'

export function createChatController() {
  const app = new Hono<AppEnv>()
  app.use('*', requireAuth())

  app.get('/threads', requireWorkspacePermission('workspace:read'), async (c) => {
    const result = await listChatThreads(getActorOrThrow(c), getBindings(c))
    return jsonOk(c, result)
  })

  app.get(
    '/threads/:threadId/messages',
    requireWorkspacePermission('workspace:read'),
    async (c) => {
      const result = await getThreadMessages(
        getActorOrThrow(c),
        c.req.param('threadId'),
        getBindings(c)
      )
      return jsonOk(c, result)
    }
  )

  app.post(
    '/messages',
    requireWorkspacePermission('workspace:read'),
    aiRateLimitMiddleware(),
    zValidator('json', chatMessageInputSchema, zodValidationHook),
    async (c) => {
      const waitUntil = (promise: Promise<unknown>) => {
        try {
          c.executionCtx.waitUntil(promise)
        } catch {
          void promise
        }
      }
      const result = await sendChatMessage(
        getActorOrThrow(c),
        c.req.valid('json'),
        getBindings(c),
        undefined,
        c.req.header(APP_CONSTANTS.REQUEST_ID_HEADER),
        waitUntil
      )
      return jsonCreated(c, result)
    }
  )

  app.get('/workflows', requireWorkspacePermission('ai:read'), async (c) => {
    const result = await listWorkflows(getActorOrThrow(c), getBindings(c))
    return jsonOk(c, result)
  })

  app.post(
    '/workflows',
    requireWorkspacePermission('ai:approve_draft'),
    aiRateLimitMiddleware(),
    zValidator('json', createWorkflowFormSchema, zodValidationHook),
    async (c) => {
      const result = await createWorkflow(
        getActorOrThrow(c),
        c.req.valid('json'),
        getBindings(c),
        c.req.header(APP_CONSTANTS.REQUEST_ID_HEADER)
      )
      return jsonCreated(c, result)
    }
  )

  app.patch(
    '/workflows/:id',
    requireWorkspacePermission('ai:approve_draft'),
    zValidator('json', updateWorkflowSchema, zodValidationHook),
    async (c) => {
      const result = await updateWorkflow(
        getActorOrThrow(c),
        c.req.param('id'),
        c.req.valid('json'),
        getBindings(c),
        c.req.header(APP_CONSTANTS.REQUEST_ID_HEADER)
      )
      return jsonOk(c, result)
    }
  )

  app.post(
    '/workflows/:id/run',
    requireWorkspacePermission('ai:approve_draft'),
    aiRateLimitMiddleware(),
    async (c) => {
      const result = await runWorkflowNow(
        getActorOrThrow(c),
        c.req.param('id'),
        getBindings(c),
        c.req.header(APP_CONSTANTS.REQUEST_ID_HEADER)
      )
      return jsonOk(c, result)
    }
  )

  app.delete('/workflows/:id', requireWorkspacePermission('ai:approve_draft'), async (c) => {
    const result = await deleteWorkflow(
      getActorOrThrow(c),
      c.req.param('id'),
      getBindings(c),
      c.req.header(APP_CONSTANTS.REQUEST_ID_HEADER)
    )
    return jsonOk(c, result)
  })

  return app
}
