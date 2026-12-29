import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { zodValidationHook } from '@/server/api/async-handler'
import { parseIdempotencyKeyHeader } from '@/server/api/module-helpers'
import {
  getActorOrThrow,
  requireAuth,
  requireVerifiedEmail,
  requireWorkspacePermission
} from '@/server/api/middleware/auth'
import { aiRateLimitMiddleware } from '@/server/api/middleware/rate-limit'
import { jsonCreated, jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { businessTypeFields, isValidIanaTimezone } from '@/shared/auth-schemas'
import { deleteWorkspaceSchema, workspaceContactFields } from '@/shared/ops-schemas'
import { starterDraftRequestSchema } from '@/shared/starter-seed-schemas'
import {
  deleteCurrentWorkspace,
  listDeletedWorkspaces,
  requestWorkspaceDeletionCode,
  restoreDeletedWorkspace
} from './workspace-deletion.service'
import { generateStarterMenuDraft } from './workspace-starter-draft.service'
import {
  createWorkspace,
  getCurrentWorkspace,
  listUserWorkspaces,
  updateCurrentWorkspace
} from './workspace.service'

const workspaceIdParamSchema = z.object({ workspaceId: z.string().uuid('ID toko tidak valid') })

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

const createWorkspaceSchema = z
  .object({
    name: z.string().trim().min(2, 'Nama toko minimal 2 karakter').max(100),
    slug: z
      .string()
      .trim()
      .min(2)
      .max(60)
      .regex(SLUG_RE, 'Slug hanya boleh huruf kecil, angka, dan tanda hubung')
      .optional(),
    businessType: businessTypeFields.businessType,
    businessTypeLabel: businessTypeFields.businessTypeLabel.optional(),
    timezone: z
      .string()
      .trim()
      .min(3)
      .max(64)
      .refine(isValidIanaTimezone, { message: 'Zona waktu tidak valid' })
      .optional(),
    currency: z
      .string()
      .trim()
      .transform((value) => value.toUpperCase())
      .refine((value) => value === 'IDR', { message: 'Saat ini hanya mata uang IDR yang didukung' })
      .optional()
  })
  .strict()

const updateWorkspaceSchema = z
  .object({
    name: z.string().trim().min(2, 'Nama toko minimal 2 karakter').max(100).optional(),
    businessType: businessTypeFields.businessType.optional(),
    businessTypeLabel: businessTypeFields.businessTypeLabel.optional(),
    timezone: z
      .string()
      .trim()
      .min(3)
      .max(64)
      .refine(isValidIanaTimezone, { message: 'Zona waktu tidak valid' })
      .optional(),
    address: workspaceContactFields.address.optional(),
    phone: workspaceContactFields.phone.optional(),
    receiptFooter: workspaceContactFields.receiptFooter.optional(),
    taxRateBps: z.number().int().min(0).max(3000).optional(),
    serviceRateBps: z.number().int().min(0).max(3000).optional(),
    logoAssetId: z.string().uuid('Berkas logo tidak valid').nullable().optional()
  })
  .strict()

export function createWorkspaceController() {
  const router = new Hono<AppEnv>()

  router.get('/', requireAuth(), async (c) => {
    const actor = getActorOrThrow(c)
    const bindings = c.get('bindings') ?? c.env ?? {}
    const items = await listUserWorkspaces(actor, bindings)
    return jsonOk(c, items)
  })

  router.get('/current', requireWorkspacePermission('workspace:read'), async (c) => {
    const actor = getActorOrThrow(c)
    const bindings = c.get('bindings') ?? c.env ?? {}
    const detail = await getCurrentWorkspace(actor, bindings)
    return jsonOk(c, detail)
  })

  router.post(
    '/',
    requireAuth(),
    requireVerifiedEmail(),
    zValidator('json', createWorkspaceSchema, zodValidationHook),
    async (c) => {
      const actor = getActorOrThrow(c)
      const input = c.req.valid('json')
      const bindings = c.get('bindings') ?? c.env ?? {}
      const result = await createWorkspace(
        actor,
        input,
        bindings,
        c.get('requestId'),
        parseIdempotencyKeyHeader(c.req.header('idempotency-key'))
      )
      return jsonCreated(c, result)
    }
  )

  router.patch(
    '/current',
    requireVerifiedEmail(),
    requireWorkspacePermission('workspace:manage'),
    zValidator('json', updateWorkspaceSchema, zodValidationHook),
    async (c) => {
      const actor = getActorOrThrow(c)
      const input = c.req.valid('json')
      const bindings = c.get('bindings') ?? c.env ?? {}
      const updated = await updateCurrentWorkspace(actor, input, bindings, c.get('requestId'))
      return jsonOk(c, updated)
    }
  )

  router.post(
    '/starter-draft',
    requireAuth(),
    requireVerifiedEmail(),
    aiRateLimitMiddleware(),
    zValidator('json', starterDraftRequestSchema, zodValidationHook),
    async (c) => {
      const bindings = c.get('bindings') ?? c.env ?? {}
      return jsonOk(c, await generateStarterMenuDraft(c.req.valid('json'), bindings))
    }
  )

  mountDeletionRoutes(router)

  return router
}

function mountDeletionRoutes(router: Hono<AppEnv>) {
  router.post(
    '/current/deletion-code',
    requireVerifiedEmail(),
    requireWorkspacePermission('workspace:manage'),
    async (c) => {
      const bindings = c.get('bindings') ?? c.env ?? {}
      return jsonOk(c, await requestWorkspaceDeletionCode(getActorOrThrow(c), bindings))
    }
  )

  router.delete(
    '/current',
    requireVerifiedEmail(),
    requireWorkspacePermission('workspace:manage'),
    zValidator('json', deleteWorkspaceSchema, zodValidationHook),
    async (c) => {
      const bindings = c.get('bindings') ?? c.env ?? {}
      const deleted = await deleteCurrentWorkspace(
        getActorOrThrow(c),
        c.req.valid('json'),
        bindings,
        c.get('requestId')
      )
      return jsonOk(c, deleted)
    }
  )

  router.get('/deleted', requireAuth(), async (c) => {
    const bindings = c.get('bindings') ?? c.env ?? {}
    return jsonOk(c, await listDeletedWorkspaces(getActorOrThrow(c), bindings))
  })

  router.post(
    '/:workspaceId/restore',
    requireAuth(),
    requireVerifiedEmail(),
    zValidator('param', workspaceIdParamSchema, zodValidationHook),
    async (c) => {
      const bindings = c.get('bindings') ?? c.env ?? {}
      const restored = await restoreDeletedWorkspace(
        getActorOrThrow(c),
        c.req.valid('param').workspaceId,
        bindings,
        c.get('requestId')
      )
      return jsonOk(c, restored)
    }
  )
}
