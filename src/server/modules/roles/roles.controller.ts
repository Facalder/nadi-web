import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { zodValidationHook } from '@/server/api/async-handler'
import {
  getActorOrThrow,
  requireVerifiedEmail,
  requireWorkspacePermission
} from '@/server/api/middleware/auth'
import { jsonCreated, jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { rolePermissionsSchema } from '@/shared/permissions'
import { ROLE_SLUG_RE } from '@/shared/routes'
import {
  createWorkspaceRole,
  deleteWorkspaceRole,
  listWorkspaceRoles,
  updateWorkspaceRole
} from './roles.service'

const roleIdParamSchema = z.object({
  roleId: z.string().uuid('roleId harus berupa UUID valid')
})

const roleSlugSchema = z
  .string()
  .trim()
  .min(2, 'Slug role minimal 2 karakter')
  .max(60, 'Slug role maksimal 60 karakter')
  .regex(ROLE_SLUG_RE, 'Slug role wajib format kebab-case')

const createRoleSchema = z
  .object({
    name: z.string().trim().min(2, 'Nama role minimal 2 karakter').max(60),
    slug: roleSlugSchema.optional(),
    description: z.string().trim().max(240).nullable().optional(),
    permissions: rolePermissionsSchema,
    maxPoAmountIdr: z.number().int().min(0).max(1000000000).nullable().optional(),
    maxDiscountPercent: z.number().int().min(0).max(100).nullable().optional()
  })
  .strict()

const updateRoleSchema = z
  .object({
    name: z.string().trim().min(2, 'Nama role minimal 2 karakter').max(60).optional(),
    slug: roleSlugSchema.optional(),
    description: z.string().trim().max(240).nullable().optional(),
    permissions: rolePermissionsSchema.optional(),
    maxPoAmountIdr: z.number().int().min(0).max(1000000000).nullable().optional(),
    maxDiscountPercent: z.number().int().min(0).max(100).nullable().optional()
  })
  .strict()

export function createRolesController() {
  const router = new Hono<AppEnv>()

  router.get('/', requireWorkspacePermission('roles:read'), async (c) => {
    const actor = getActorOrThrow(c)
    const bindings = c.get('bindings') ?? c.env ?? {}
    const items = await listWorkspaceRoles(actor, bindings)
    return jsonOk(c, items)
  })

  router.post(
    '/',
    requireVerifiedEmail(),
    requireWorkspacePermission('roles:manage'),
    zValidator('json', createRoleSchema, zodValidationHook),
    async (c) => {
      const actor = getActorOrThrow(c)
      const input = c.req.valid('json')
      const bindings = c.get('bindings') ?? c.env ?? {}
      const created = await createWorkspaceRole(actor, input, bindings, c.get('requestId'))
      return jsonCreated(c, created)
    }
  )

  router.patch(
    '/:roleId',
    requireVerifiedEmail(),
    requireWorkspacePermission('roles:manage'),
    zValidator('param', roleIdParamSchema, zodValidationHook),
    zValidator('json', updateRoleSchema, zodValidationHook),
    async (c) => {
      const actor = getActorOrThrow(c)
      const { roleId } = c.req.valid('param')
      const input = c.req.valid('json')
      const bindings = c.get('bindings') ?? c.env ?? {}
      const updated = await updateWorkspaceRole(actor, roleId, input, bindings, c.get('requestId'))
      return jsonOk(c, updated)
    }
  )

  router.delete(
    '/:roleId',
    requireVerifiedEmail(),
    requireWorkspacePermission('roles:manage'),
    zValidator('param', roleIdParamSchema, zodValidationHook),
    async (c) => {
      const actor = getActorOrThrow(c)
      const { roleId } = c.req.valid('param')
      const bindings = c.get('bindings') ?? c.env ?? {}
      const deleted = await deleteWorkspaceRole(actor, roleId, bindings, c.get('requestId'))
      return jsonOk(c, deleted)
    }
  )

  return router
}
