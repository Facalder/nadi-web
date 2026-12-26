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
import { customerBatchActionSchema } from '@/shared/batch-schemas'
import { CUSTOMER_SEGMENTS } from '@/shared/enums'
import { isValidPhoneNumber } from '@/shared/phone'
import { runCustomersBatchAction } from './customers-batch.service'
import {
  createWorkspaceCustomer,
  deleteWorkspaceCustomer,
  getWorkspaceCustomer,
  listMaskedWorkspaceCustomers,
  listWorkspaceCustomers,
  updateWorkspaceCustomer
} from './customers.service'

const customerIdParamSchema = z.object({
  customerId: z.string().uuid('customerId harus berupa UUID valid')
})

const listCustomersQuerySchema = z.object({
  cursor: z.string().trim().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  q: z.string().trim().max(80).optional(),
  segmentTag: z.enum(CUSTOMER_SEGMENTS).optional(),
  archived: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional()
})

const requiredPhoneSchema = z
  .string()
  .trim()
  .min(1, 'Nomor WA/HP pelanggan wajib diisi')
  .max(30, 'Nomor WA/HP maksimal 30 karakter')
  .refine((val) => isValidPhoneNumber(val), { message: 'Nomor WA/HP minimal 8 digit angka' })

const optionalPhoneSchema = z
  .string()
  .trim()
  .max(30, 'Nomor WA/HP maksimal 30 karakter')
  .refine((val) => val === '' || isValidPhoneNumber(val), {
    message: 'Nomor WA/HP minimal 8 digit angka'
  })
  .nullable()
  .optional()

const createCustomerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Nama pelanggan minimal 2 karakter').max(120),
    phone: requiredPhoneSchema,
    email: z.string().trim().email('Format email tidak valid').max(120).nullable().optional(),
    address: z.string().trim().max(300).nullable().optional(),
    segmentTag: z.enum(CUSTOMER_SEGMENTS).optional()
  })
  .strict()

const updateCustomerSchema = createCustomerSchema
  .partial()
  .extend({ phone: optionalPhoneSchema, doNotContact: z.boolean().optional() })
  .strict()

export function createCustomersController() {
  const router = new Hono<AppEnv>()

  router.get(
    '/',
    requireWorkspacePermission('customers:read'),
    zValidator('query', listCustomersQuerySchema, zodValidationHook),
    async (c) => {
      const data = await listWorkspaceCustomers(
        getActorOrThrow(c),
        c.req.valid('query'),
        getBindings(c)
      )
      return jsonOk(c, data)
    }
  )

  router.post(
    '/batch',
    requireWorkspacePermission('customers:manage'),
    zValidator('json', customerBatchActionSchema, zodValidationHook),
    async (c) =>
      jsonOk(
        c,
        await runCustomersBatchAction(getActorOrThrow(c), c.req.valid('json'), getBindings(c))
      )
  )

  router.get(
    '/masked',
    requireWorkspacePermission('ai:read'),
    zValidator('query', listCustomersQuerySchema, zodValidationHook),
    async (c) => {
      const data = await listMaskedWorkspaceCustomers(
        getActorOrThrow(c),
        c.req.valid('query'),
        getBindings(c)
      )
      return jsonOk(c, data)
    }
  )

  router.get(
    '/:customerId',
    requireWorkspacePermission('customers:read'),
    zValidator('param', customerIdParamSchema, zodValidationHook),
    async (c) => {
      const { customerId } = c.req.valid('param')
      const data = await getWorkspaceCustomer(getActorOrThrow(c), customerId, getBindings(c))
      return jsonOk(c, data)
    }
  )

  router.post(
    '/',
    requireWorkspacePermission('customers:manage'),
    zValidator('json', createCustomerSchema, zodValidationHook),
    async (c) => {
      const data = await createWorkspaceCustomer(
        getActorOrThrow(c),
        c.req.valid('json'),
        getBindings(c),
        c.get('requestId')
      )
      return jsonCreated(c, data)
    }
  )

  router.patch(
    '/:customerId',
    requireWorkspacePermission('customers:manage'),
    zValidator('param', customerIdParamSchema, zodValidationHook),
    zValidator('json', updateCustomerSchema, zodValidationHook),
    async (c) => {
      const { customerId } = c.req.valid('param')
      const data = await updateWorkspaceCustomer(
        getActorOrThrow(c),
        customerId,
        c.req.valid('json'),
        getBindings(c)
      )
      return jsonOk(c, data)
    }
  )

  router.delete(
    '/:customerId',
    requireWorkspacePermission('customers:manage'),
    zValidator('param', customerIdParamSchema, zodValidationHook),
    async (c) => {
      const { customerId } = c.req.valid('param')
      const data = await deleteWorkspaceCustomer(
        getActorOrThrow(c),
        customerId,
        getBindings(c),
        c.get('requestId')
      )
      return jsonOk(c, data)
    }
  )

  return router
}
