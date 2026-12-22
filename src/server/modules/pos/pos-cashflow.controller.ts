import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { zodValidationHook } from '@/server/api/async-handler'
import {
  getActorOrThrow,
  getBindings,
  requireWorkspacePermission
} from '@/server/api/middleware/auth'
import { jsonCreated, jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { CASHFLOW_CATEGORIES, CASHFLOW_ENTRY_TYPES } from '@/shared/enums'
import {
  createWorkspaceCashflow,
  deleteWorkspaceCashflow,
  listWorkspaceCashflow
} from './pos-cashflow.service'

const entryIdParam = z.object({ entryId: z.string().uuid('entryId harus UUID valid') })

const listCashflowQuery = z.object({
  cursor: z.string().trim().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  entryType: z.enum(CASHFLOW_ENTRY_TYPES).optional(),
  category: z.enum(CASHFLOW_CATEGORIES).optional()
})

const createCashflowSchema = z
  .object({
    entryType: z.enum(CASHFLOW_ENTRY_TYPES),
    category: z.enum(CASHFLOW_CATEGORIES).optional(),
    description: z.string().trim().min(2).max(240),
    amountIdr: z.number().int().min(1).max(1000000000),
    occurredAt: z.string().trim().min(1).optional()
  })
  .strict()

export function mountPosCashflowRoutes(router: Hono<AppEnv>): void {
  router.get(
    '/cashflow',
    requireWorkspacePermission('cashflow:read'),
    zValidator('query', listCashflowQuery, zodValidationHook),
    async (c) =>
      jsonOk(
        c,
        await listWorkspaceCashflow(getActorOrThrow(c), c.req.valid('query'), getBindings(c))
      )
  )

  router.post(
    '/cashflow',
    requireWorkspacePermission('cashflow:manage'),
    zValidator('json', createCashflowSchema, zodValidationHook),
    async (c) =>
      jsonCreated(
        c,
        await createWorkspaceCashflow(
          getActorOrThrow(c),
          c.req.valid('json'),
          getBindings(c),
          c.get('requestId')
        )
      )
  )

  router.delete(
    '/cashflow/:entryId',
    requireWorkspacePermission('cashflow:manage'),
    zValidator('param', entryIdParam, zodValidationHook),
    async (c) => {
      const { entryId } = c.req.valid('param')
      return jsonOk(
        c,
        await deleteWorkspaceCashflow(
          getActorOrThrow(c),
          entryId,
          getBindings(c),
          c.get('requestId')
        )
      )
    }
  )
}
