import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { zodValidationHook } from '@/server/api/async-handler'
import {
  getActorOrThrow,
  getBindings,
  requireVerifiedEmail,
  requireWorkspacePermission
} from '@/server/api/middleware/auth'
import { jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { AUDIT_EVENT_CATEGORIES } from '@/shared/enums'
import { scanIntervalHoursSchema, scanIntervalMinutesSchema } from '@/shared/scan-schedule'
import {
  activateKillSwitch,
  getWorkspacePolicy,
  listWorkspaceAuditLogs,
  resumeKillSwitch,
  updateWorkspacePolicy
} from './governance.service'

const updatePolicySchema = z
  .object({
    proactiveScanEnabled: z.boolean().optional(),
    scanIntervalHours: scanIntervalHoursSchema.optional(),
    scanIntervalMinutes: scanIntervalMinutesSchema.optional(),
    maxPoAmountIdr: z.number().int().min(0).max(1000000000).optional(),
    maxDiscountPercent: z.number().int().min(0).max(100).optional(),
    managerMaxPoAmountIdr: z.number().int().min(0).max(1000000000).optional(),
    managerMaxDiscountPercent: z.number().int().min(0).max(100).optional(),
    autoRestockEnabled: z.boolean().optional(),
    autoRestockMaxOrderIdr: z.number().int().min(0).max(1000000000).optional(),
    autoRestockDailyMaxIdr: z.number().int().min(0).max(1000000000).optional()
  })
  .strict()

const activateKillSwitchSchema = z
  .object({
    reason: z.string().trim().min(3, 'Alasan penghentian minimal 3 karakter').max(240)
  })
  .strict()

const resumeKillSwitchSchema = z
  .object({
    note: z.string().trim().max(240).optional()
  })
  .strict()

const listAuditLogsQuerySchema = z.object({
  cursor: z.string().trim().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  eventCategory: z.enum(AUDIT_EVENT_CATEGORIES).optional(),
  entityType: z.string().trim().min(1).max(60).optional()
})

export function createGovernanceController() {
  const router = new Hono<AppEnv>()

  router.get('/policy', requireWorkspacePermission('ai:read'), async (c) => {
    const data = await getWorkspacePolicy(getActorOrThrow(c), getBindings(c))
    return jsonOk(c, data)
  })

  router.patch(
    '/policy',
    requireVerifiedEmail(),
    requireWorkspacePermission('ai:governance'),
    zValidator('json', updatePolicySchema, zodValidationHook),
    async (c) => {
      const data = await updateWorkspacePolicy(
        getActorOrThrow(c),
        c.req.valid('json'),
        getBindings(c),
        c.get('requestId')
      )
      return jsonOk(c, data)
    }
  )

  router.post(
    '/kill-switch',
    requireVerifiedEmail(),
    requireWorkspacePermission('ai:governance'),
    zValidator('json', activateKillSwitchSchema, zodValidationHook),
    async (c) => {
      const data = await activateKillSwitch(
        getActorOrThrow(c),
        c.req.valid('json'),
        getBindings(c),
        c.get('requestId')
      )
      return jsonOk(c, data)
    }
  )

  router.post(
    '/kill-switch/resume',
    requireVerifiedEmail(),
    requireWorkspacePermission('ai:governance'),
    zValidator('json', resumeKillSwitchSchema, zodValidationHook),
    async (c) => {
      const data = await resumeKillSwitch(
        getActorOrThrow(c),
        c.req.valid('json'),
        getBindings(c),
        c.get('requestId')
      )
      return jsonOk(c, data)
    }
  )

  router.get(
    '/audit-logs',
    requireWorkspacePermission('audit:read'),
    zValidator('query', listAuditLogsQuerySchema, zodValidationHook),
    async (c) => {
      const data = await listWorkspaceAuditLogs(
        getActorOrThrow(c),
        c.req.valid('query'),
        getBindings(c)
      )
      return jsonOk(c, data)
    }
  )

  return router
}
