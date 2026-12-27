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
import {
  POS_FULFILLMENT_STATUSES,
  POS_ORDER_TYPES,
  POS_PAYMENT_METHODS,
  POS_SHIFT_STATUSES,
  POS_TRANSACTION_STATUSES
} from '@/shared/enums'
import { mountPosCashflowRoutes } from './pos-cashflow.controller'
import { getWorkspacePosConfig } from './pos-config.service'
import {
  closeWorkspaceShift,
  getWorkspaceKitchenPulse,
  listWorkspaceKitchenQueue,
  listWorkspaceRecentKitchen,
  listWorkspaceShifts,
  listWorkspaceVoidedKitchen,
  openWorkspaceShift,
  updateWorkspaceKitchenStatus
} from './pos-shifts.service'
import {
  checkoutPosTransaction,
  getWorkspaceTransaction,
  listWorkspaceTransactions
} from './pos.service'
import { checkWorkspaceCheckoutStock } from './pos-stock.service'
import { voidWorkspaceTransaction } from './pos-void.service'

const shiftIdParam = z.object({ shiftId: z.string().uuid('shiftId harus UUID valid') })
const txIdParam = z.object({ transactionId: z.string().uuid('transactionId harus UUID valid') })

const listShiftsQuery = z.object({
  cursor: z.string().trim().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  status: z.enum(POS_SHIFT_STATUSES).optional(),
  mine: z.literal('true').optional()
})

const shiftCashSchema = z
  .object({
    openingCashIdr: z.number().int().min(0).max(1000000000),
    notes: z.string().trim().max(240).nullable().optional()
  })
  .strict()

const closeShiftSchema = z
  .object({
    actualCashIdr: z.number().int().min(0).max(1000000000),
    notes: z.string().trim().max(240).nullable().optional()
  })
  .strict()

const listTxQuery = z.object({
  cursor: z.string().trim().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  q: z.string().trim().max(80).optional(),
  status: z.enum(POS_TRANSACTION_STATUSES).optional(),
  fulfillmentStatus: z.enum(POS_FULFILLMENT_STATUSES).optional(),
  shiftId: z.string().uuid().optional()
})

const checkoutSchema = z
  .object({
    shiftId: z.string().uuid().nullable().optional(),
    customerId: z.string().uuid().nullable().optional(),
    customerName: z.string().trim().max(80).nullable().optional(),
    promoId: z.string().uuid().nullable().optional(),
    orderType: z.enum(POS_ORDER_TYPES).optional(),
    tableLabel: z.string().trim().max(20).nullable().optional(),
    paymentMethod: z.enum(POS_PAYMENT_METHODS),
    paymentReference: z.string().trim().max(80).nullable().optional(),
    amountPaidIdr: z.number().int().min(0).max(1000000000),
    idempotencyKey: z.string().trim().min(4).max(100).optional(),
    notes: z.string().trim().max(240).nullable().optional(),
    items: z
      .array(
        z
          .object({
            productId: z.string().uuid(),
            qty: z.number().int().min(1).max(10000),
            optionIds: z.array(z.string().uuid()).max(100).default([]),
            note: z.string().trim().max(120).nullable().optional()
          })
          .strict()
      )
      .min(1)
      .max(100)
  })
  .strict()

const stockCheckSchema = z.object({ items: checkoutSchema.shape.items }).strict()

const voidSchema = z
  .object({
    reason: z.string().trim().min(3, 'Alasan pembatalan minimal 3 karakter').max(240),
    refundOutsideDrawer: z.boolean().optional()
  })
  .strict()

const kitchenStatusSchema = z
  .object({ fulfillmentStatus: z.enum(['queued', 'preparing', 'ready', 'completed']) })
  .strict()

function mountPosShiftAndKitchenRoutes(router: Hono<AppEnv>): void {
  router.get(
    '/shifts',
    requireWorkspacePermission('pos:shift'),
    zValidator('query', listShiftsQuery, zodValidationHook),
    async (c) =>
      jsonOk(c, await listWorkspaceShifts(getActorOrThrow(c), c.req.valid('query'), getBindings(c)))
  )
  router.post(
    '/shifts/open',
    requireWorkspacePermission('pos:shift'),
    zValidator('json', shiftCashSchema, zodValidationHook),
    async (c) =>
      jsonCreated(
        c,
        await openWorkspaceShift(
          getActorOrThrow(c),
          c.req.valid('json'),
          getBindings(c),
          c.get('requestId')
        )
      )
  )
  router.post(
    '/shifts/:shiftId/close',
    requireWorkspacePermission('pos:shift'),
    zValidator('param', shiftIdParam, zodValidationHook),
    zValidator('json', closeShiftSchema, zodValidationHook),
    async (c) => {
      const { shiftId } = c.req.valid('param')
      return jsonOk(
        c,
        await closeWorkspaceShift(
          getActorOrThrow(c),
          shiftId,
          c.req.valid('json'),
          getBindings(c),
          c.get('requestId')
        )
      )
    }
  )
  router.get('/kitchen', requireWorkspacePermission('pos:kitchen'), async (c) =>
    jsonOk(c, await listWorkspaceKitchenQueue(getActorOrThrow(c), getBindings(c)))
  )
  router.get('/kitchen/pulse', requireWorkspacePermission('pos:kitchen'), async (c) =>
    jsonOk(c, await getWorkspaceKitchenPulse(getActorOrThrow(c), getBindings(c)))
  )
  router.get('/kitchen/recent', requireWorkspacePermission('pos:kitchen'), async (c) =>
    jsonOk(c, await listWorkspaceRecentKitchen(getActorOrThrow(c), getBindings(c)))
  )
  router.get('/kitchen/voided', requireWorkspacePermission('pos:kitchen'), async (c) =>
    jsonOk(c, await listWorkspaceVoidedKitchen(getActorOrThrow(c), getBindings(c)))
  )
  router.patch(
    '/kitchen/:transactionId/status',
    requireWorkspacePermission('pos:kitchen'),
    zValidator('param', txIdParam, zodValidationHook),
    zValidator('json', kitchenStatusSchema, zodValidationHook),
    async (c) => {
      const { transactionId } = c.req.valid('param')
      return jsonOk(
        c,
        await updateWorkspaceKitchenStatus(
          getActorOrThrow(c),
          transactionId,
          c.req.valid('json'),
          getBindings(c)
        )
      )
    }
  )
}

export function createPosController() {
  const router = new Hono<AppEnv>()
  mountPosShiftAndKitchenRoutes(router)
  mountPosCashflowRoutes(router)

  router.get('/config', requireWorkspacePermission('pos:transact'), async (c) =>
    jsonOk(c, await getWorkspacePosConfig(getActorOrThrow(c), getBindings(c)))
  )
  router.get(
    '/transactions',
    requireWorkspacePermission('pos:transact'),
    zValidator('query', listTxQuery, zodValidationHook),
    async (c) =>
      jsonOk(
        c,
        await listWorkspaceTransactions(getActorOrThrow(c), c.req.valid('query'), getBindings(c))
      )
  )
  router.get(
    '/transactions/:transactionId',
    requireWorkspacePermission('pos:transact'),
    zValidator('param', txIdParam, zodValidationHook),
    async (c) => {
      const { transactionId } = c.req.valid('param')
      return jsonOk(
        c,
        await getWorkspaceTransaction(getActorOrThrow(c), transactionId, getBindings(c))
      )
    }
  )
  router.post(
    '/checkout/check',
    requireWorkspacePermission('pos:transact'),
    zValidator('json', stockCheckSchema, zodValidationHook),
    async (c) =>
      jsonOk(
        c,
        await checkWorkspaceCheckoutStock(getActorOrThrow(c), c.req.valid('json'), getBindings(c))
      )
  )
  router.post(
    '/transactions',
    requireWorkspacePermission('pos:transact'),
    zValidator('json', checkoutSchema, zodValidationHook),
    async (c) => {
      const result = await checkoutPosTransaction(
        getActorOrThrow(c),
        c.req.valid('json'),
        getBindings(c)
      )
      return jsonOk(c, result.transaction, result.idempotentReplay ? 200 : 201)
    }
  )
  router.post(
    '/transactions/:transactionId/void',
    requireWorkspacePermission('pos:void'),
    zValidator('param', txIdParam, zodValidationHook),
    zValidator('json', voidSchema, zodValidationHook),
    async (c) => {
      const { transactionId } = c.req.valid('param')
      return jsonOk(
        c,
        await voidWorkspaceTransaction(
          getActorOrThrow(c),
          transactionId,
          c.req.valid('json'),
          getBindings(c),
          c.get('requestId')
        )
      )
    }
  )
  return router
}
