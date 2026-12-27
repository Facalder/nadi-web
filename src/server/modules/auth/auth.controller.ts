import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { zodValidationHook } from '@/server/api/async-handler'
import { getActorOrThrow, getBindings, requireAuth } from '@/server/api/middleware/auth'
import { authRateLimitMiddleware } from '@/server/api/middleware/rate-limit'
import { jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { APP_CONSTANTS } from '@/shared/constants'
import { sendVerificationOtpRequestSchema } from '@/shared/auth-schemas'
import { accountProfileFormSchema } from '@/shared/ops-schemas'
import { guardAndForwardSendVerificationOtp } from './auth-otp-guard'
import {
  listAccountDevices,
  revokeAccountDevice,
  revokeOtherDevices
} from './auth-sessions.service'
import {
  completeFirstPasswordChange,
  forwardBetterAuthJson,
  forwardBetterAuthRequest,
  getCurrentActorContext,
  switchActiveWorkspace
} from './auth.service'

const switchWorkspaceSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId harus berupa UUID valid')
  })
  .strict()

const firstPasswordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, 'Password sementara wajib diisi')
      .max(APP_CONSTANTS.MAX_PASSWORD_LENGTH),
    newPassword: z
      .string()
      .min(APP_CONSTANTS.MIN_PASSWORD_LENGTH, 'Password baru minimal 8 karakter')
      .max(APP_CONSTANTS.MAX_PASSWORD_LENGTH)
  })
  .strict()

function registerDeviceRoutes(router: Hono<AppEnv>) {
  router.get('/sessions', requireAuth(), async (c) => {
    return jsonOk(c, await listAccountDevices(getActorOrThrow(c), getBindings(c)))
  })

  router.post('/sessions/revoke-others', requireAuth(), async (c) => {
    const result = await revokeOtherDevices(getActorOrThrow(c), getBindings(c), c.get('requestId'))
    return jsonOk(c, result)
  })

  router.delete('/sessions/:sessionId', requireAuth(), async (c) => {
    const result = await revokeAccountDevice(
      getActorOrThrow(c),
      c.req.param('sessionId'),
      getBindings(c),
      c.get('requestId')
    )
    return jsonOk(c, result)
  })
}

export function createAuthController() {
  const router = new Hono<AppEnv>()

  router.get('/me', requireAuth({ allowMustChangePassword: true }), async (c) => {
    const actor = getActorOrThrow(c)
    const data = await getCurrentActorContext(actor, getBindings(c))
    return jsonOk(c, data)
  })

  registerDeviceRoutes(router)

  router.post(
    '/active-workspace',
    requireAuth(),
    zValidator('json', switchWorkspaceSchema, zodValidationHook),
    async (c) => {
      const actor = getActorOrThrow(c)
      const input = c.req.valid('json')
      const workspace = await switchActiveWorkspace(
        actor,
        input,
        getBindings(c),
        c.get('requestId')
      )
      return jsonOk(c, workspace)
    }
  )

  router.post(
    '/first-password',
    authRateLimitMiddleware(),
    requireAuth({ allowMustChangePassword: true }),
    zValidator('json', firstPasswordSchema, zodValidationHook),
    async (c) => {
      const actor = getActorOrThrow(c)
      const input = c.req.valid('json')
      const result = await completeFirstPasswordChange(
        actor,
        input,
        getBindings(c),
        c.get('requestId')
      )
      return jsonOk(c, result)
    }
  )

  router.post(
    '/email-otp/send-verification-otp',
    authRateLimitMiddleware(),
    zValidator('json', sendVerificationOtpRequestSchema, zodValidationHook),
    async (c) => {
      const input = c.req.valid('json')
      return guardAndForwardSendVerificationOtp(c.req.raw, input, getBindings(c))
    }
  )

  router.post(
    '/update-user',
    authRateLimitMiddleware(),
    requireAuth(),
    zValidator('json', accountProfileFormSchema.strict(), zodValidationHook),
    async (c) => forwardBetterAuthJson(c.req.raw, c.req.valid('json'), getBindings(c))
  )

  router.all('/*', authRateLimitMiddleware(), async (c) => {
    return forwardBetterAuthRequest(c.req.raw, getBindings(c))
  })

  return router
}
