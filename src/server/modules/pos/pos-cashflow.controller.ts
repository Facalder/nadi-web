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
import { cashflowBatchActionSchema } from '@/shared/batch-schemas'
import { CASHFLOW_CATEGORIES, CASHFLOW_ENTRY_TYPES } from '@/shared/enums'
import { cashflowBreakdownQuerySchema, cashflowRangeQuerySchema } from '@/shared/insight-filters'
import { runCashflowBatchAction } from './pos-cashflow-batch.service'
import { getWorkspaceCashflowBreakdown } from './pos-cashflow-breakdown.service'
import {
  createWorkspaceCashflow,
  deleteWorkspaceCashflow,
  getWorkspaceCashflowSummary,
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
    occurredAt: z.string().trim().min(1).optional(),
    shiftId: z.string().uuid().nullable().optional()
  })
  .strict()

export function mountPosCashflowRoutes(router: Hono<AppEnv>): void {
  router.get(
    '/cashflow/summary',
    requireWorkspacePermission('cashflow:read'),
    zValidator('query', cashflowRangeQuerySchema, zodValidationHook),
    async (c) =>
      jsonOk(
        c,
        await getWorkspaceCashflowSummary(getActorOrThrow(c), c.req.valid('query'), getBindings(c))
      )
  )
  router.get(
    '/cashflow/breakdown',
    requireWorkspacePermission('cashflow:read'),
    zValidator('query', cashflowBreakdownQuerySchema, zodValidationHook),
    async (c) =>
      jsonOk(
        c,
        await getWorkspaceCashflowBreakdown(
          getActorOrThrow(c),
          c.req.valid('query'),
          getBindings(c)
        )
      )
  )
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
    '/cashflow/batch',
    requireWorkspacePermission('cashflow:manage'),
    zValidator('json', cashflowBatchActionSchema, zodValidationHook),
    async (c) =>
      jsonOk(
        c,
        await runCashflowBatchAction(getActorOrThrow(c), c.req.valid('json'), getBindings(c))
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
