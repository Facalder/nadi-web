import 'server-only'
import { and, count, countDistinct, eq, gte, inArray, isNull, sql } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import {
  aiActionProposals,
  aiChatMessages,
  dataImports,
  posTransactions,
  products,
  promos,
  purchaseOrders,
  workspaces
} from '@/server/db/schema'
import { computeQuietMaintenanceWindow, sharePercent } from '@/shared/monitoring-format'
import type { FeatureAdoptionItemDto, MonitoringTrendsDto } from '@/shared/monitoring-schemas'

const WIB_OFFSET_SECONDS = 7 * 3600

export async function loadOwnerInteractionInsights(
  db: AppDatabase,
  fromDate: string
): Promise<
  Pick<MonitoringTrendsDto, 'featureAdoption' | 'aiResponses' | 'quietMaintenanceWindow'>
> {
  const since = new Date(`${fromDate}T00:00:00+07:00`)
  const hourExpr = sql<number>`cast(strftime('%H', ${posTransactions.transactedAt} / 1000 + ${WIB_OFFSET_SECONDS}, 'unixepoch') as integer)`
  const activeWs = and(eq(workspaces.status, 'active'), isNull(workspaces.deletedAt))

  const [
    activeStoresRows,
    posStores,
    catalogStores,
    promoStores,
    importStores,
    poStores,
    aiStores,
    proposalRows,
    hourlyRows
  ] = await db.batch([
    db.select({ total: count() }).from(workspaces).where(activeWs),
    db
      .select({ total: countDistinct(posTransactions.workspaceId) })
      .from(posTransactions)
      .innerJoin(workspaces, eq(posTransactions.workspaceId, workspaces.id))
      .where(
        and(activeWs, gte(posTransactions.transactedAt, since), isNull(posTransactions.deletedAt))
      ),
    db
      .select({ total: countDistinct(products.workspaceId) })
      .from(products)
      .innerJoin(workspaces, eq(products.workspaceId, workspaces.id))
      .where(and(activeWs, isNull(products.deletedAt))),
    db
      .select({ total: countDistinct(promos.workspaceId) })
      .from(promos)
      .innerJoin(workspaces, eq(promos.workspaceId, workspaces.id))
      .where(and(activeWs, isNull(promos.deletedAt))),
    db
      .select({ total: countDistinct(dataImports.workspaceId) })
      .from(dataImports)
      .innerJoin(workspaces, eq(dataImports.workspaceId, workspaces.id))
      .where(and(activeWs, gte(dataImports.createdAt, since), isNull(dataImports.deletedAt))),
    db
      .select({ total: countDistinct(purchaseOrders.workspaceId) })
      .from(purchaseOrders)
      .innerJoin(workspaces, eq(purchaseOrders.workspaceId, workspaces.id))
      .where(and(activeWs, gte(purchaseOrders.createdAt, since), isNull(purchaseOrders.deletedAt))),
    db
      .select({ total: countDistinct(aiChatMessages.workspaceId) })
      .from(aiChatMessages)
      .innerJoin(workspaces, eq(aiChatMessages.workspaceId, workspaces.id))
      .where(and(activeWs, gte(aiChatMessages.createdAt, since))),
    db
      .select({ status: aiActionProposals.status, total: count() })
      .from(aiActionProposals)
      .where(
        and(
          gte(aiActionProposals.createdAt, since),
          inArray(aiActionProposals.status, [
            'approved',
            'modified_approved',
            'rejected',
            'expired',
            'executed'
          ])
        )
      )
      .groupBy(aiActionProposals.status),
    db
      .select({ hour: hourExpr, count: count() })
      .from(posTransactions)
      .where(and(gte(posTransactions.transactedAt, since), isNull(posTransactions.deletedAt)))
      .groupBy(hourExpr)
  ])

  const activeStores = activeStoresRows[0]?.total ?? 0
  const item = (
    key: FeatureAdoptionItemDto['key'],
    rows: Array<{ total: number }>
  ): FeatureAdoptionItemDto => {
    const stores = rows[0]?.total ?? 0
    return { key, stores, percent: sharePercent(stores, activeStores) }
  }

  const byStatus = new Map(proposalRows.map((row) => [row.status, row.total]))
  const approved = (byStatus.get('approved') ?? 0) + (byStatus.get('executed') ?? 0)
  const modified = byStatus.get('modified_approved') ?? 0
  const rejected = byStatus.get('rejected') ?? 0
  const expired = byStatus.get('expired') ?? 0

  return {
    featureAdoption: {
      activeStores,
      items: [
        item('pos', posStores),
        item('catalog', catalogStores),
        item('assistant', aiStores),
        item('promos', promoStores),
        item('purchase_orders', poStores),
        item('imports', importStores)
      ].sort((a, b) => b.stores - a.stores)
    },
    aiResponses: {
      total: approved + modified + rejected + expired,
      approved,
      modified,
      rejected,
      expired
    },
    quietMaintenanceWindow: computeQuietMaintenanceWindow(hourlyRows)
  }
}
