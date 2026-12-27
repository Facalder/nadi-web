import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { zodValidationHook } from '@/server/api/async-handler'
import { getBindings } from '@/server/api/middleware/auth'
import { jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { assertCronSecret, handleScheduledCron } from './hitl-cron.service'

const cronSchema = z.object({ cron: z.string().trim().min(1).max(40) }).strict()

export function createCronController() {
  const router = new Hono<AppEnv>()

  router.post('/cron', zValidator('json', cronSchema, zodValidationHook), async (c) => {
    await assertCronSecret(c.req.header('authorization'), getBindings(c))
    return jsonOk(c, await handleScheduledCron(c.req.valid('json').cron, getBindings(c)))
  })

  return router
}
