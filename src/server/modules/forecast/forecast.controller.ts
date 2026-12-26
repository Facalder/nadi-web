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
import { CALENDAR_EVENT_CATEGORIES, FORECAST_HORIZON_TYPES } from '@/shared/enums'
import {
  createWorkspaceCalendarEvent,
  deleteWorkspaceCalendarEvent,
  listWorkspaceCalendarEvents,
  updateWorkspaceCalendarEvent
} from './forecast-calendar.service'
import {
  generateWorkspaceForecasts,
  listWorkspaceForecasts,
  listWorkspaceRollups
} from './forecast.service'
import { getWorkspacePurchasePlan } from './purchase-plan.service'

const DATE_YMD_RE = /^\d{4}-\d{2}-\d{2}$/
const eventIdParam = z.object({ eventId: z.string().uuid('eventId harus UUID valid') })

const listCalendarQuery = z.object({
  cursor: z.string().trim().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  fromDate: z.string().regex(DATE_YMD_RE).optional(),
  toDate: z.string().regex(DATE_YMD_RE).optional()
})

const createCalendarSchema = z
  .object({
    eventDate: z.string().regex(DATE_YMD_RE, 'Format tanggal wajib YYYY-MM-DD'),
    title: z.string().trim().min(2).max(120),
    eventCategory: z.enum(CALENDAR_EVENT_CATEGORIES),
    impactWeightBps: z.number().int().min(5000).max(30000).optional(),
    isRecurringMonthly: z.boolean().optional(),
    notes: z.string().trim().max(300).nullable().optional()
  })
  .strict()

const updateCalendarSchema = createCalendarSchema.partial().strict()

const listForecastQuery = z.object({
  cursor: z.string().trim().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  fromDate: z.string().regex(DATE_YMD_RE).optional(),
  toDate: z.string().regex(DATE_YMD_RE).optional(),
  minStockoutRisk: z.coerce.number().int().min(0).max(100).optional()
})

const generateForecastSchema = z
  .object({
    horizonDays: z.number().int().min(1).max(14).optional(),
    horizonType: z.enum(FORECAST_HORIZON_TYPES).optional()
  })
  .strict()

const rollupsQuery = z.object({
  days: z.coerce.number().int().min(1).max(90).optional().default(30)
})

function mountCalendarRoutes(router: Hono<AppEnv>): void {
  router.get(
    '/calendar',
    requireWorkspacePermission('forecast:read'),
    zValidator('query', listCalendarQuery, zodValidationHook),
    async (c) =>
      jsonOk(
        c,
        await listWorkspaceCalendarEvents(getActorOrThrow(c), c.req.valid('query'), getBindings(c))
      )
  )
  router.post(
    '/calendar',
    requireWorkspacePermission('forecast:manage'),
    zValidator('json', createCalendarSchema, zodValidationHook),
    async (c) =>
      jsonCreated(
        c,
        await createWorkspaceCalendarEvent(
          getActorOrThrow(c),
          c.req.valid('json'),
          getBindings(c),
          c.get('requestId')
        )
      )
  )
  router.patch(
    '/calendar/:eventId',
    requireWorkspacePermission('forecast:manage'),
    zValidator('param', eventIdParam, zodValidationHook),
    zValidator('json', updateCalendarSchema, zodValidationHook),
    async (c) => {
      const { eventId } = c.req.valid('param')
      return jsonOk(
        c,
        await updateWorkspaceCalendarEvent(
          getActorOrThrow(c),
          eventId,
          c.req.valid('json'),
          getBindings(c)
        )
      )
    }
  )
  router.delete(
    '/calendar/:eventId',
    requireWorkspacePermission('forecast:manage'),
    zValidator('param', eventIdParam, zodValidationHook),
    async (c) => {
      const { eventId } = c.req.valid('param')
      return jsonOk(
        c,
        await deleteWorkspaceCalendarEvent(
          getActorOrThrow(c),
          eventId,
          getBindings(c),
          c.get('requestId')
        )
      )
    }
  )
}

export function createForecastController() {
  const router = new Hono<AppEnv>()
  mountCalendarRoutes(router)

  router.get(
    '/',
    requireWorkspacePermission('forecast:read'),
    zValidator('query', listForecastQuery, zodValidationHook),
    async (c) =>
      jsonOk(
        c,
        await listWorkspaceForecasts(getActorOrThrow(c), c.req.valid('query'), getBindings(c))
      )
  )
  router.get('/plan', requireWorkspacePermission('forecast:read'), async (c) =>
    jsonOk(c, await getWorkspacePurchasePlan(getActorOrThrow(c), getBindings(c)))
  )
  router.post(
    '/generate',
    requireWorkspacePermission('forecast:manage'),
    zValidator('json', generateForecastSchema, zodValidationHook),
    async (c) =>
      jsonCreated(
        c,
        await generateWorkspaceForecasts(getActorOrThrow(c), c.req.valid('json'), getBindings(c))
      )
  )
  router.get(
    '/rollups',
    requireWorkspacePermission('forecast:read'),
    zValidator('query', rollupsQuery, zodValidationHook),
    async (c) => {
      const { days } = c.req.valid('query')
      return jsonOk(c, await listWorkspaceRollups(getActorOrThrow(c), days, getBindings(c)))
    }
  )

  return router
}
