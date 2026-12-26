import 'server-only'
import { BadRequestError, NotFoundError } from '@/server/api/errors'
import {
  buildCursorPage,
  bumpModuleCache,
  bumpRbacCache,
  decodeTimestampCursor,
  requireDb,
  resolvePageLimit
} from '@/server/api/module-helpers'
import { getCacheStore } from '@/server/cache'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import { getServerEnv } from '@/server/env'
import { getLogger } from '@/server/logging/logger'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import type { CursorPage } from '@/shared/api-contract'
import {
  findWorkspaceDetailNonPii,
  listWorkspacesCursor,
  loadPlatformSummaryCounts,
  loadWorkspaceStatsMap,
  updateWorkspaceStatusBatch
} from './admin.repository'
import type {
  AdminPlatformSummaryDto,
  AdminWorkspaceDetailDto,
  AdminWorkspaceListItemDto,
  ListAdminWorkspacesQuery,
  RawSummaryCounts,
  UpdateWorkspaceStatusInput,
  UpdateWorkspaceStatusResultDto
} from './admin.types'

function aggregateSummaryDto(raw: RawSummaryCounts, now: Date): AdminPlatformSummaryDto {
  let activeUsers = 0
  let deletedUsers = 0
  for (const row of raw.userRows) {
    if (row.deletedAt === null) {
      activeUsers += Number(row.count)
    } else {
      deletedUsers += Number(row.count)
    }
  }

  let activeWorkspaces = 0
  let suspendedWorkspaces = 0
  const byBusinessType: Record<string, number> = {}
  for (const row of raw.wsRows) {
    const cnt = Number(row.count)
    if (row.status === 'active') activeWorkspaces += cnt
    if (row.status === 'suspended') suspendedWorkspaces += cnt
    byBusinessType[row.businessType] = (byBusinessType[row.businessType] ?? 0) + cnt
  }

  let posTotal = 0
  let posVoided = 0
  for (const row of raw.txRows) {
    const cnt = Number(row.count)
    posTotal += cnt
    if (row.status === 'voided') posVoided += cnt
  }

  let importsRealCount = 0
  let importsSyntheticCount = 0
  let totalR2Bytes = 0
  for (const row of raw.importRows) {
    const cnt = Number(row.count)
    totalR2Bytes += Number(row.totalBytes)
    if (row.isSynthetic) {
      importsSyntheticCount += cnt
    } else {
      importsRealCount += cnt
    }
  }

  let totalRunsCount = 0
  let totalInputTokens = 0
  let totalOutputTokens = 0
  const runsByStatus: Record<string, number> = {}
  for (const row of raw.runRows) {
    const cnt = Number(row.count)
    totalRunsCount += cnt
    totalInputTokens += Number(row.inputTokens)
    totalOutputTokens += Number(row.outputTokens)
    runsByStatus[row.status] = cnt
  }

  const proposalsByStatus: Record<string, number> = {}
  for (const row of raw.proposalRows) {
    proposalsByStatus[row.status] = Number(row.count)
  }

  return {
    users: { activeCount: activeUsers, deletedCount: deletedUsers },
    workspaces: {
      totalActiveCount: activeWorkspaces,
      suspendedCount: suspendedWorkspaces,
      byBusinessType
    },
    operations: {
      activeProductsCount: raw.productsCount,
      posTransactionsCount: posTotal,
      posVoidedCount: posVoided,
      importsRealCount,
      importsSyntheticCount,
      totalR2Bytes
    },
    ai: {
      totalRunsCount,
      totalInputTokens,
      totalOutputTokens,
      runsByStatus,
      proposalsByStatus
    },
    generatedAt: now.toISOString()
  }
}

function computeStuckIndicators(
  productsCount: number,
  transactionsCount: number,
  voidedTransactionsCount: number,
  createdAt: Date,
  now: Date
) {
  const ageDays = (now.getTime() - createdAt.getTime()) / 86_400_000
  const emptyCatalogOverThreeDays = productsCount === 0 && ageDays >= 3
  const highVoidRatio =
    transactionsCount >= 5 && voidedTransactionsCount / transactionsCount >= 0.25
  return { emptyCatalogOverThreeDays, highVoidRatio }
}

export async function getPlatformSummary(
  bindings: RuntimeBindings
): Promise<AdminPlatformSummaryDto> {
  const store = getCacheStore(bindings.CACHE_KV, bindings)
  try {
    const version = await store.getVersion('admin')
    const cached = await store.get<AdminPlatformSummaryDto>(`admin:v${version}:summary`)
    if (cached) {
      return cached
    }
  } catch (error) {
    getLogger().warn({ err: error }, 'Cache get ringkasan admin gagal')
  }

  const raw = await loadPlatformSummaryCounts(requireDb(bindings))
  const dto = aggregateSummaryDto(raw, new Date())
  const ttlSeconds = Math.max(60, getServerEnv(bindings).CACHE_MIN_TTL_SECONDS)
  try {
    const version = await store.getVersion('admin')
    await store.set(`admin:v${version}:summary`, dto, ttlSeconds)
  } catch (error) {
    getLogger().warn({ err: error }, 'Cache set ringkasan admin gagal')
  }
  return dto
}

export async function listPlatformWorkspaces(
  query: ListAdminWorkspacesQuery,
  bindings: RuntimeBindings
): Promise<CursorPage<AdminWorkspaceListItemDto>> {
  const db = requireDb(bindings)
  const limit = resolvePageLimit(query.limit, bindings)
  const cursor = query.cursor ? decodeTimestampCursor(query.cursor) : null
  const rows = await listWorkspacesCursor(db, query, limit, cursor)
  const page = buildCursorPage(rows, limit, (item) => ({
    timestamp: item.createdAt,
    id: item.id
  }))

  const stats = await loadWorkspaceStatsMap(
    db,
    page.items.map((item) => item.id)
  )
  const now = new Date()

  return {
    ...page,
    items: page.items.map((ws) => {
      const productsCount = stats.productCounts.get(ws.id) ?? 0
      const tx = stats.txStats.get(ws.id) ?? { total: 0, voided: 0 }
      return {
        id: ws.id,
        name: ws.name,
        slug: ws.slug,
        ownerId: ws.ownerId,
        ownerEmail: ws.ownerEmail,
        businessType: ws.businessType,
        businessTypeLabel: ws.businessTypeLabel,
        status: ws.status,
        suspendedReason: ws.suspendedReason,
        productsCount,
        transactionsCount: tx.total,
        voidedTransactionsCount: tx.voided,
        stuckIndicators: computeStuckIndicators(
          productsCount,
          tx.total,
          tx.voided,
          ws.createdAt,
          now
        ),
        createdAt: ws.createdAt.toISOString()
      }
    })
  }
}

export async function getPlatformWorkspaceDetail(
  workspaceId: string,
  bindings: RuntimeBindings
): Promise<AdminWorkspaceDetailDto> {
  const db = requireDb(bindings)
  const detail = await findWorkspaceDetailNonPii(db, workspaceId)
  if (!detail) {
    throw new NotFoundError('Toko tidak ditemukan')
  }
  const stats = await loadWorkspaceStatsMap(db, [workspaceId])
  const productsCount = stats.productCounts.get(workspaceId) ?? 0
  const tx = stats.txStats.get(workspaceId) ?? { total: 0, voided: 0 }
  const ws = detail.workspace
  const now = new Date()

  return {
    id: ws.id,
    name: ws.name,
    slug: ws.slug,
    ownerId: ws.ownerId,
    ownerEmail: ws.ownerEmail,
    businessType: ws.businessType,
    businessTypeLabel: ws.businessTypeLabel,
    status: ws.status,
    suspendedReason: ws.suspendedReason,
    timezone: ws.timezone,
    currency: ws.currency,
    productsCount,
    transactionsCount: tx.total,
    voidedTransactionsCount: tx.voided,
    stuckIndicators: computeStuckIndicators(productsCount, tx.total, tx.voided, ws.createdAt, now),
    membersCount: detail.membersCount,
    aiPolicy: detail.policy
      ? {
          proactiveScanEnabled: detail.policy.proactiveScanEnabled,
          killSwitchActive: detail.policy.killSwitchActive,
          killSwitchReason: detail.policy.killSwitchReason,
          scanIntervalHours: detail.policy.scanIntervalHours,
          lastProactiveScanAt: detail.policy.lastProactiveScanAt
            ? detail.policy.lastProactiveScanAt.toISOString()
            : null
        }
      : null,
    productNamesSample: detail.productNamesSample,
    recentImports: detail.recentImports.map((imp) => ({
      ...imp,
      createdAt: imp.createdAt.toISOString()
    })),
    recentAiRuns: detail.recentAiRuns.map((run) => ({
      ...run,
      createdAt: run.createdAt.toISOString()
    })),
    createdAt: ws.createdAt.toISOString()
  }
}

export async function updatePlatformWorkspaceStatus(
  actor: AuthActor,
  workspaceId: string,
  input: UpdateWorkspaceStatusInput,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<UpdateWorkspaceStatusResultDto> {
  const db = requireDb(bindings)
  const detail = await findWorkspaceDetailNonPii(db, workspaceId)
  if (!detail) {
    throw new NotFoundError('Toko tidak ditemukan')
  }
  if (input.status === 'suspended' && !input.suspendedReason?.trim()) {
    throw new BadRequestError('Alasan penangguhan toko wajib diisi')
  }
  const now = new Date()
  const reason = input.status === 'suspended' ? (input.suspendedReason?.trim() ?? null) : null
  await updateWorkspaceStatusBatch(db, {
    workspaceId,
    nextStatus: input.status,
    suspendedReason: reason,
    actorId: actor.userId,
    actorRole: actor.role,
    requestId,
    now
  })
  await Promise.all([bumpModuleCache('admin', bindings), bumpRbacCache(workspaceId, bindings)])
  return {
    workspaceId,
    previousStatus: detail.workspace.status,
    status: input.status,
    suspendedReason: reason,
    updatedAt: now.toISOString()
  }
}
