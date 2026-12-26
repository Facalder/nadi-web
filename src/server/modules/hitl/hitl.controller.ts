import 'server-only'
import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { APP_CONSTANTS } from '@/shared/constants'
import {
  AI_ACTION_TYPES,
  AI_AGENT_RUN_STATUSES,
  AI_AGENT_TRIGGER_TYPES,
  AI_INSIGHT_TYPES,
  AI_PROPOSAL_STATUSES,
  AI_REPORT_PERIODS,
  MESSAGE_SIMULATION_STATUSES
} from '@/shared/enums'
import { zodValidationHook } from '@/server/api/async-handler'
import {
  getActorOrThrow,
  getBindings,
  requireAuth,
  requireWorkspacePermission
} from '@/server/api/middleware/auth'
import { aiRateLimitMiddleware } from '@/server/api/middleware/rate-limit'
import { jsonCreated, jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import {
  acknowledgeWorkspaceInsight,
  decidePendingProposal,
  listWorkspaceAgentRuns,
  listWorkspaceInsights,
  listWorkspaceMessageSimulations,
  listWorkspaceProposals,
  openWorkspaceMessage,
  triggerWorkspaceScan
} from './hitl.service'
import { getStoreScreening, proposeFromScreening } from './hitl-screening.service'

const listInsightsQuerySchema = z.object({
  reportPeriod: z.enum(AI_REPORT_PERIODS).optional(),
  insightType: z.enum(AI_INSIGHT_TYPES).optional(),
  unacknowledgedOnly: z.coerce.boolean().optional(),
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional()
})

const listProposalsQuerySchema = z.object({
  riskTier: z.coerce.number().int().min(1).max(2).optional(),
  status: z.enum(AI_PROPOSAL_STATUSES).optional(),
  actionType: z.enum(AI_ACTION_TYPES).optional(),
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional()
})

const listRunsQuerySchema = z.object({
  status: z.enum(AI_AGENT_RUN_STATUSES).optional(),
  triggerType: z.enum(AI_AGENT_TRIGGER_TYPES).optional(),
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional()
})

const listSimulationsQuerySchema = z.object({
  status: z.enum(MESSAGE_SIMULATION_STATUSES).optional(),
  proposalId: z.string().min(1).optional(),
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional()
})

const triggerScanSchema = z.object({
  triggerType: z.enum(AI_AGENT_TRIGGER_TYPES).optional(),
  reportPeriod: z.enum(AI_REPORT_PERIODS).optional(),
  force: z.boolean().optional()
})

const decideProposalSchema = z.object({
  decision: z.enum(['approve', 'reject']),
  modifiedPayload: z.record(z.string(), z.unknown()).optional(),
  decisionNote: z.string().trim().max(400).optional(),
  idempotencyKey: z.string().trim().min(1).max(120).optional()
})

const screeningProposalSchema = z.object({ findingId: z.string().trim().min(1).max(120) })

function registerReadRoutes(app: Hono<AppEnv>) {
  app.get(
    '/insights',
    requireWorkspacePermission('ai:read'),
    zValidator('query', listInsightsQuerySchema, zodValidationHook),
    async (c) => {
      const result = await listWorkspaceInsights(
        getActorOrThrow(c),
        c.req.valid('query'),
        getBindings(c)
      )
      return jsonOk(c, result)
    }
  )

  app.get(
    '/runs',
    requireWorkspacePermission('ai:read'),
    zValidator('query', listRunsQuerySchema, zodValidationHook),
    async (c) => {
      const result = await listWorkspaceAgentRuns(
        getActorOrThrow(c),
        c.req.valid('query'),
        getBindings(c)
      )
      return jsonOk(c, result)
    }
  )

  app.get(
    '/proposals',
    requireWorkspacePermission('ai:read'),
    zValidator('query', listProposalsQuerySchema, zodValidationHook),
    async (c) => {
      const result = await listWorkspaceProposals(
        getActorOrThrow(c),
        c.req.valid('query'),
        getBindings(c)
      )
      return jsonOk(c, result)
    }
  )

  app.get(
    '/simulations',
    requireWorkspacePermission('ai:read'),
    requireWorkspacePermission('customers:read'),
    zValidator('query', listSimulationsQuerySchema, zodValidationHook),
    async (c) => {
      const result = await listWorkspaceMessageSimulations(
        getActorOrThrow(c),
        c.req.valid('query'),
        getBindings(c)
      )
      return jsonOk(c, result)
    }
  )
}

function registerMutationRoutes(app: Hono<AppEnv>) {
  app.post('/insights/:insightId/acknowledge', requireWorkspacePermission('ai:read'), async (c) => {
    const result = await acknowledgeWorkspaceInsight(
      getActorOrThrow(c),
      c.req.param('insightId'),
      getBindings(c),
      c.req.header(APP_CONSTANTS.REQUEST_ID_HEADER)
    )
    return jsonOk(c, result)
  })

  app.post(
    '/scan',
    requireWorkspacePermission('ai:approve_draft'),
    aiRateLimitMiddleware(),
    zValidator('json', triggerScanSchema, zodValidationHook),
    async (c) => {
      const result = await triggerWorkspaceScan(
        getActorOrThrow(c),
        c.req.valid('json'),
        getBindings(c),
        c.req.header(APP_CONSTANTS.REQUEST_ID_HEADER)
      )
      return jsonCreated(c, result)
    }
  )

  app.get('/screening', requireWorkspacePermission('ai:read'), async (c) =>
    jsonOk(c, await getStoreScreening(getActorOrThrow(c), getBindings(c)))
  )

  app.post(
    '/screening/propose',
    requireWorkspacePermission('ai:approve_draft'),
    zValidator('json', screeningProposalSchema, zodValidationHook),
    async (c) =>
      jsonCreated(
        c,
        await proposeFromScreening(
          getActorOrThrow(c),
          c.req.valid('json').findingId,
          getBindings(c)
        )
      )
  )

  app.post(
    '/simulations/:simulationId/open',
    requireWorkspacePermission('ai:read'),
    requireWorkspacePermission('customers:read'),
    async (c) => {
      const result = await openWorkspaceMessage(
        getActorOrThrow(c),
        c.req.param('simulationId'),
        getBindings(c)
      )
      return jsonOk(c, result)
    }
  )

  app.post(
    '/proposals/:proposalId/decide',
    requireWorkspacePermission('ai:approve_critical'),
    zValidator('json', decideProposalSchema, zodValidationHook),
    async (c) => {
      const result = await decidePendingProposal(
        getActorOrThrow(c),
        c.req.param('proposalId'),
        c.req.valid('json'),
        getBindings(c),
        c.req.header(APP_CONSTANTS.REQUEST_ID_HEADER)
      )
      return jsonOk(c, result)
    }
  )
}

export function createHitlController() {
  const app = new Hono<AppEnv>()
  app.use('*', requireAuth())
  registerReadRoutes(app)
  registerMutationRoutes(app)
  return app
}
