import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { zodValidationHook } from '@/server/api/async-handler'
import { getActorOrThrow, getBindings, requireWorkspaceAccess } from '@/server/api/middleware/auth'
import { jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { globalSearchQuerySchema } from '@/shared/search-query'
import { searchWorkspace } from './search.service'

export function createSearchController() {
  const app = new Hono<AppEnv>()

  app.use('*', requireWorkspaceAccess())

  app.get('/', zValidator('query', globalSearchQuerySchema, zodValidationHook), async (c) => {
    const result = await searchWorkspace(getActorOrThrow(c), c.req.valid('query'), getBindings(c))
    return jsonOk(c, result)
  })

  return app
}
