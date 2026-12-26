import 'server-only'
import { zValidator } from '@hono/zod-validator'
import type { Hono } from 'hono'
import { z } from 'zod'
import { zodValidationHook } from '@/server/api/async-handler'
import {
  getActorOrThrow,
  getBindings,
  requireWorkspacePermission
} from '@/server/api/middleware/auth'
import { jsonCreated, jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { supplierPriceSchema, supplierSearchSchema } from '@/shared/supplier-discovery'
import {
  addSupplierPrice,
  compareSupplierOffers,
  searchNearbySuppliers
} from './catalog-discovery.service'

const offerQuerySchema = z.object({ productId: z.string().trim().min(1) })

export function mountCatalogDiscoveryRoutes(router: Hono<AppEnv>): void {
  router.post(
    '/suppliers/discover',
    requireWorkspacePermission('suppliers:read'),
    zValidator('json', supplierSearchSchema, zodValidationHook),
    async (c) =>
      jsonOk(
        c,
        await searchNearbySuppliers(getActorOrThrow(c), c.req.valid('json'), getBindings(c))
      )
  )
  router.get(
    '/suppliers/offers',
    requireWorkspacePermission('suppliers:read'),
    zValidator('query', offerQuerySchema, zodValidationHook),
    async (c) =>
      jsonOk(
        c,
        await compareSupplierOffers(
          getActorOrThrow(c),
          c.req.valid('query').productId,
          getBindings(c)
        )
      )
  )
  router.post(
    '/suppliers/prices',
    requireWorkspacePermission('suppliers:manage'),
    zValidator('json', supplierPriceSchema, zodValidationHook),
    async (c) =>
      jsonCreated(
        c,
        await addSupplierPrice(getActorOrThrow(c), c.req.valid('json'), getBindings(c))
      )
  )
}
