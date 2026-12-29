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
import { APP_CONSTANTS } from '@/shared/constants'
import { extraPermissionsSchema } from '@/shared/permissions'
import {
  listWorkspaceMembers,
  provisionWorkspaceMember,
  removeWorkspaceMember,
  resetWorkspaceMemberPassword,
  updateWorkspaceMember
} from './members.service'

const memberIdParamSchema = z.object({
  memberId: z.string().uuid('memberId harus berupa UUID valid')
})

const listMembersQuerySchema = z.object({
  cursor: z.string().trim().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  q: z.string().trim().max(80).optional(),
  activeOnly: z
    .enum(['true', 'false'])
    .optional()
    .transform((val) => (val === undefined ? undefined : val === 'true'))
})

const provisionMemberSchema = z
  .object({
    name: z.string().trim().min(2, 'Nama karyawan minimal 2 karakter').max(100),
    email: z
      .string()
      .trim()
      .email('Format email karyawan tidak valid')
      .optional()
      .or(z.literal('')),
    temporaryPassword: z
      .string()
      .min(
        APP_CONSTANTS.MIN_PASSWORD_LENGTH,
        `Password sementara minimal ${APP_CONSTANTS.MIN_PASSWORD_LENGTH} karakter`
      )
      .max(APP_CONSTANTS.MAX_PASSWORD_LENGTH),
    roleId: z.string().uuid('Pilihan peran karyawan tidak valid'),
    employeeCode: z.string().trim().min(1).max(32).nullable().optional(),
    jobTitle: z.string().trim().min(1).max(80).nullable().optional(),
    extraPermissions: extraPermissionsSchema.nullable().optional()
  })
  .strict()

const updateMemberSchema = z
  .object({
    roleId: z.string().uuid('roleId harus berupa UUID valid').optional(),
    employeeCode: z.string().trim().min(1).max(32).nullable().optional(),
    jobTitle: z.string().trim().min(1).max(80).nullable().optional(),
    extraPermissions: extraPermissionsSchema.nullable().optional(),
    isActive: z.boolean().optional()
  })
  .strict()

const resetMemberPasswordSchema = z
  .object({
    temporaryPassword: z
      .string()
      .min(
        APP_CONSTANTS.MIN_PASSWORD_LENGTH,
        `Password sementara minimal ${APP_CONSTANTS.MIN_PASSWORD_LENGTH} karakter`
      )
      .max(APP_CONSTANTS.MAX_PASSWORD_LENGTH)
  })
  .strict()

export function createMembersController() {
  const router = new Hono<AppEnv>()

  router.get(
    '/',
    requireWorkspacePermission('members:read'),
    zValidator('query', listMembersQuerySchema, zodValidationHook),
    async (c) => {
      const actor = getActorOrThrow(c)
      const query = c.req.valid('query')
      const bindings = c.get('bindings') ?? c.env ?? {}
      const page = await listWorkspaceMembers(actor, query, bindings)
      return jsonOk(c, page)
    }
  )

  router.post(
    '/',
    requireVerifiedEmail(),
    requireWorkspacePermission('members:manage'),
    zValidator('json', provisionMemberSchema, zodValidationHook),
    async (c) => {
      const actor = getActorOrThrow(c)
      const input = c.req.valid('json')
      const bindings = c.get('bindings') ?? c.env ?? {}
      const created = await provisionWorkspaceMember(actor, input, bindings, c.get('requestId'))
      return jsonCreated(c, created)
    }
  )

  router.patch(
    '/:memberId',
    requireVerifiedEmail(),
    requireWorkspacePermission('members:manage'),
    zValidator('param', memberIdParamSchema, zodValidationHook),
    zValidator('json', updateMemberSchema, zodValidationHook),
    async (c) => {
      const actor = getActorOrThrow(c)
      const { memberId } = c.req.valid('param')
      const input = c.req.valid('json')
      const bindings = c.get('bindings') ?? c.env ?? {}
      const updated = await updateWorkspaceMember(
        actor,
        memberId,
        input,
        bindings,
        c.get('requestId')
      )
      return jsonOk(c, updated)
    }
  )

  router.post(
    '/:memberId/reset-password',
    requireVerifiedEmail(),
    requireWorkspacePermission('members:manage'),
    zValidator('param', memberIdParamSchema, zodValidationHook),
    zValidator('json', resetMemberPasswordSchema, zodValidationHook),
    async (c) => {
      const actor = getActorOrThrow(c)
      const { memberId } = c.req.valid('param')
      const input = c.req.valid('json')
      const bindings = c.get('bindings') ?? c.env ?? {}
      const result = await resetWorkspaceMemberPassword(
        actor,
        memberId,
        input,
        bindings,
        c.get('requestId')
      )
      return jsonOk(c, result)
    }
  )

  router.delete(
    '/:memberId',
    requireVerifiedEmail(),
    requireWorkspacePermission('members:manage'),
    zValidator('param', memberIdParamSchema, zodValidationHook),
    async (c) => {
      const actor = getActorOrThrow(c)
      const { memberId } = c.req.valid('param')
      const bindings = c.get('bindings') ?? c.env ?? {}
      const result = await removeWorkspaceMember(actor, memberId, bindings, c.get('requestId'))
      return jsonOk(c, result)
    }
  )

  return router
}
