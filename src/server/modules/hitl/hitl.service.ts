import 'server-only'
import { NotFoundError } from '@/server/api/errors'
import {
  buildCursorPage,
  bumpModuleCache,
  decodeTimestampCursor,
  requireActiveWorkspace,
  requireDb,
  resolvePageLimit
} from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import { markEntityNotificationsReadSafe } from '@/server/modules/notifications/notifications.service'
import type { CursorPage } from '@/shared/api-contract'
import { hasPermission } from '@/shared/permissions'
import { buildWhatsAppUrl } from '@/shared/whatsapp'
import { mapProposalDto } from './hitl-analyzer'
import { acknowledgeInsightBatch, markSimulationOpened } from './hitl-record-mutations'
import {
  findCustomerNamesByMaskCodes,
  findInsightById,
  findSimulationById,
  listInsightsCursor,
  listProposalsCursor,
  listRunsCursor,
  listSimulationsCursor
} from './hitl-queries'
import { runWorkspaceScanCore } from './hitl-scanner'
import type {
  AgentRunDto,
  HitlServiceDeps,
  InsightDto,
  ListInsightsQuery,
  ListProposalsQuery,
  ListRunsQuery,
  ListSimulationsQuery,
  MessageSimulationDto,
  ProposalDto,
  ScanResultDto,
  TriggerScanInput
} from './hitl.types'

export { runAutoWorkspaceScanSafe } from './hitl-cron.service'
export { decidePendingProposal } from './hitl-execution.service'

type InsightRow = Awaited<ReturnType<typeof listInsightsCursor>>[number]
type RunRow = Awaited<ReturnType<typeof listRunsCursor>>[number]
type SimulationRow = Awaited<ReturnType<typeof listSimulationsCursor>>[number]

function parseMetricsSafe(raw: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(raw) as unknown
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {}
  } catch {
    return {}
  }
}

function mapInsightDto(row: InsightRow): InsightDto {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    runId: row.runId,
    reportPeriod: row.reportPeriod,
    insightType: row.insightType,
    healthStatus: row.healthStatus,
    severity: row.severity,
    title: row.title,
    summaryText: row.summaryText,
    metrics: parseMetricsSafe(row.metricsJson),
    productId: row.productId,
    validUntil: row.validUntil ? row.validUntil.toISOString() : null,
    acknowledgedAt: row.acknowledgedAt ? row.acknowledgedAt.toISOString() : null,
    acknowledgedBy: row.acknowledgedBy,
    createdAt: row.createdAt.toISOString()
  }
}

function mapRunDto(row: RunRow): AgentRunDto {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    triggerType: row.triggerType,
    triggeredBy: row.triggeredBy,
    status: row.status,
    modelId: row.modelId,
    inputTokens: row.inputTokens,
    outputTokens: row.outputTokens,
    maskedContextDigest: row.maskedContextDigest,
    errorCode: row.errorCode,
    startedAt: row.startedAt.toISOString(),
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString()
  }
}

const readMaskCode = (proposal: ProposalDto): string => {
  const code = proposal.proposedPayload.customerMaskCode
  return typeof code === 'string' ? code : ''
}

function mapSimulationDto(row: SimulationRow): MessageSimulationDto {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    proposalId: row.proposalId,
    customerId: row.customerId,
    customerName: row.customerName,
    whatsappUrl: row.doNotContact ? null : buildWhatsAppUrl(row.customerPhone, row.renderedMessage),
    channel: row.channel,
    renderedMessage: row.renderedMessage,
    status: row.status,
    simulatedAt: row.simulatedAt ? row.simulatedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString()
  }
}

export async function listWorkspaceInsights(
  actor: AuthActor,
  query: ListInsightsQuery,
  bindings: RuntimeBindings
): Promise<CursorPage<InsightDto>> {
  const workspace = requireActiveWorkspace(actor)
  const limit = resolvePageLimit(query.limit, bindings)
  const cursor = query.cursor ? decodeTimestampCursor(query.cursor) : null
  const rows = await listInsightsCursor(
    requireDb(bindings),
    workspace.workspaceId,
    query,
    limit,
    cursor
  )
  const page = buildCursorPage(rows, limit, (item) => ({
    timestamp: item.createdAt,
    id: item.id
  }))
  return { ...page, items: page.items.map(mapInsightDto) }
}

export async function acknowledgeWorkspaceInsight(
  actor: AuthActor,
  insightId: string,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<InsightDto> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const existing = await findInsightById(db, workspace.workspaceId, insightId)
  if (!existing) {
    throw new NotFoundError('Insight AI tidak ditemukan')
  }
  const now = new Date()
  await acknowledgeInsightBatch(db, {
    workspaceId: workspace.workspaceId,
    insightId,
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    requestId,
    now
  })
  await Promise.all([
    bumpModuleCache('hitl', bindings),
    markEntityNotificationsReadSafe(
      actor,
      { entityType: 'ai_agent_run', entityId: existing.runId },
      bindings
    )
  ])
  const updated = await findInsightById(db, workspace.workspaceId, insightId)
  return mapInsightDto(updated ?? existing)
}

export async function listWorkspaceProposals(
  actor: AuthActor,
  query: ListProposalsQuery,
  bindings: RuntimeBindings
): Promise<CursorPage<ProposalDto>> {
  const workspace = requireActiveWorkspace(actor)
  const limit = resolvePageLimit(query.limit, bindings)
  const cursor = query.cursor ? decodeTimestampCursor(query.cursor) : null
  const db = requireDb(bindings)
  const canReadCustomers = hasPermission(workspace.effectivePermissions, 'customers:read')
  const rows = await listProposalsCursor(
    db,
    workspace.workspaceId,
    query,
    limit,
    cursor,
    canReadCustomers
  )
  const page = buildCursorPage(rows, limit, (item) => ({
    timestamp: item.createdAt,
    id: item.id
  }))
  const items = page.items.map(mapProposalDto)
  const names = await findCustomerNamesByMaskCodes(
    db,
    workspace.workspaceId,
    canReadCustomers ? items.map(readMaskCode).filter((code) => code !== '') : []
  )
  return {
    ...page,
    items: items.map((item) => ({ ...item, customerName: names.get(readMaskCode(item)) ?? null }))
  }
}

export async function listWorkspaceAgentRuns(
  actor: AuthActor,
  query: ListRunsQuery,
  bindings: RuntimeBindings
): Promise<CursorPage<AgentRunDto>> {
  const workspace = requireActiveWorkspace(actor)
  const limit = resolvePageLimit(query.limit, bindings)
  const cursor = query.cursor ? decodeTimestampCursor(query.cursor) : null
  const rows = await listRunsCursor(
    requireDb(bindings),
    workspace.workspaceId,
    query,
    limit,
    cursor
  )
  const page = buildCursorPage(rows, limit, (item) => ({
    timestamp: item.createdAt,
    id: item.id
  }))
  return { ...page, items: page.items.map(mapRunDto) }
}

export async function listWorkspaceMessageSimulations(
  actor: AuthActor,
  query: ListSimulationsQuery,
  bindings: RuntimeBindings
): Promise<CursorPage<MessageSimulationDto>> {
  const workspace = requireActiveWorkspace(actor)
  const limit = resolvePageLimit(query.limit, bindings)
  const cursor = query.cursor ? decodeTimestampCursor(query.cursor) : null
  const rows = await listSimulationsCursor(
    requireDb(bindings),
    workspace.workspaceId,
    query,
    limit,
    cursor
  )
  const page = buildCursorPage(rows, limit, (item) => ({
    timestamp: item.createdAt,
    id: item.id
  }))
  return { ...page, items: page.items.map(mapSimulationDto) }
}

export async function triggerWorkspaceScan(
  actor: AuthActor,
  input: TriggerScanInput,
  bindings: RuntimeBindings,
  requestId?: string,
  deps?: HitlServiceDeps
): Promise<ScanResultDto> {
  const workspace = requireActiveWorkspace(actor)
  const result = await runWorkspaceScanCore(
    requireDb(bindings),
    bindings,
    {
      workspaceId: workspace.workspaceId,
      triggerType: input.triggerType ?? 'manual',
      reportPeriod: input.reportPeriod ?? 'daily',
      triggeredBy: actor.userId,
      actorRole: workspace.roleSlug,
      force: input.force ?? true,
      throwOnBlocked: true,
      requestId
    },
    deps
  )
  return result
}

export async function openWorkspaceMessage(
  actor: AuthActor,
  simulationId: string,
  bindings: RuntimeBindings
): Promise<MessageSimulationDto> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const existing = await findSimulationById(db, workspace.workspaceId, simulationId)
  if (!existing) {
    throw new NotFoundError('Pesan tidak ditemukan')
  }
  const now = new Date()
  await markSimulationOpened(db, workspace.workspaceId, simulationId, now)
  await bumpModuleCache('hitl', bindings)
  return mapSimulationDto({ ...existing, status: 'opened', simulatedAt: now })
}
