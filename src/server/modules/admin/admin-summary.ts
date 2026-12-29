import 'server-only'
import type { AdminPlatformSummaryDto, RawSummaryCounts } from './admin.types'

export function aggregateSummaryDto(raw: RawSummaryCounts, now: Date): AdminPlatformSummaryDto {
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
