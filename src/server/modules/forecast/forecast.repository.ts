import 'server-only'
import { and, asc, desc, eq, gte, isNull, lt, lte, or } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import {
  businessCalendarEvents,
  dailySalesRollups,
  demandForecasts,
  products,
  workspaces
} from '@/server/db/schema'
import type { ForecastHorizonType, ForecastMethod } from '@/shared/enums'

export async function loadForecastInputs(
  db: AppDatabase,
  workspaceId: string,
  fromRollupDate: string
) {
  const [wsRows, productRows, rollupRows, calendarRows] = await Promise.all([
    db
      .select({ timezone: workspaces.timezone })
      .from(workspaces)
      .where(and(eq(workspaces.id, workspaceId), isNull(workspaces.deletedAt)))
      .limit(1),
    db
      .select({
        id: products.id,
        name: products.name,
        stockQty: products.stockQty,
        minStockThreshold: products.minStockThreshold,
        maxStockThreshold: products.maxStockThreshold
      })
      .from(products)
      .where(
        and(
          eq(products.workspaceId, workspaceId),
          eq(products.itemType, 'finished_good'),
          eq(products.isActive, true),
          isNull(products.deletedAt)
        )
      ),
    db
      .select({
        businessDate: dailySalesRollups.businessDate,
        productId: dailySalesRollups.productId,
        unitsSold: dailySalesRollups.unitsSold
      })
      .from(dailySalesRollups)
      .where(
        and(
          eq(dailySalesRollups.workspaceId, workspaceId),
          gte(dailySalesRollups.businessDate, fromRollupDate)
        )
      ),
    db
      .select({
        eventDate: businessCalendarEvents.eventDate,
        title: businessCalendarEvents.title,
        eventCategory: businessCalendarEvents.eventCategory,
        impactWeightBps: businessCalendarEvents.impactWeightBps,
        isRecurringMonthly: businessCalendarEvents.isRecurringMonthly
      })
      .from(businessCalendarEvents)
      .where(
        and(
          eq(businessCalendarEvents.workspaceId, workspaceId),
          isNull(businessCalendarEvents.deletedAt)
        )
      )
  ])

  return {
    timezone: wsRows[0]?.timezone ?? 'Asia/Jakarta',
    products: productRows,
    rollups: rollupRows,
    calendarEvents: calendarRows
  }
}

export async function insertForecastsBatch(
  db: AppDatabase,
  params: {
    workspaceId: string
    forecastBatchId: string
    rows: Array<{
      id: string
      productId: string
      targetDate: string
      horizonType: ForecastHorizonType
      predictedUnits: number
      lowerBoundUnits: number
      upperBoundUnits: number
      stockoutRiskScore: number
      overstockRiskScore: number
      calendarFactorsJson: string
      method: ForecastMethod
    }>
    now: Date
  }
): Promise<void> {
  if (params.rows.length === 0) {
    return
  }
  await db.insert(demandForecasts).values(
    params.rows.map((row) => ({
      ...row,
      workspaceId: params.workspaceId,
      forecastBatchId: params.forecastBatchId,
      createdAt: params.now
    }))
  )
}

export async function listForecastsCursor(
  db: AppDatabase,
  params: {
    workspaceId: string
    fromDate?: string
    toDate?: string
    minStockoutRisk?: number
    cursorCreatedAt?: Date
    cursorId?: string
    limit: number
  }
) {
  const conditions = [eq(demandForecasts.workspaceId, params.workspaceId)]
  if (params.fromDate) {
    conditions.push(gte(demandForecasts.targetDate, params.fromDate))
  }
  if (params.toDate) {
    conditions.push(lte(demandForecasts.targetDate, params.toDate))
  }
  if (params.minStockoutRisk !== undefined) {
    conditions.push(gte(demandForecasts.stockoutRiskScore, params.minStockoutRisk))
  }
  if (params.cursorCreatedAt && params.cursorId) {
    const f = or(
      lt(demandForecasts.createdAt, params.cursorCreatedAt),
      and(
        eq(demandForecasts.createdAt, params.cursorCreatedAt),
        lt(demandForecasts.id, params.cursorId)
      )
    )
    if (f) {
      conditions.push(f)
    }
  }
  return db
    .select({
      id: demandForecasts.id,
      workspaceId: demandForecasts.workspaceId,
      forecastBatchId: demandForecasts.forecastBatchId,
      productId: demandForecasts.productId,
      productName: products.name,
      targetDate: demandForecasts.targetDate,
      horizonType: demandForecasts.horizonType,
      predictedUnits: demandForecasts.predictedUnits,
      lowerBoundUnits: demandForecasts.lowerBoundUnits,
      upperBoundUnits: demandForecasts.upperBoundUnits,
      stockoutRiskScore: demandForecasts.stockoutRiskScore,
      overstockRiskScore: demandForecasts.overstockRiskScore,
      calendarFactorsJson: demandForecasts.calendarFactorsJson,
      method: demandForecasts.method,
      createdAt: demandForecasts.createdAt
    })
    .from(demandForecasts)
    .innerJoin(products, eq(demandForecasts.productId, products.id))
    .where(and(...conditions))
    .orderBy(
      desc(demandForecasts.createdAt),
      desc(demandForecasts.stockoutRiskScore),
      asc(demandForecasts.targetDate)
    )
    .limit(params.limit + 1)
}

export async function listDailyRollupsSummary(
  db: AppDatabase,
  workspaceId: string,
  fromDate: string,
  limit: number
) {
  return db
    .select({
      businessDate: dailySalesRollups.businessDate,
      productId: dailySalesRollups.productId,
      productName: products.name,
      unitsSold: dailySalesRollups.unitsSold,
      grossRevenueIdr: dailySalesRollups.grossRevenueIdr,
      netRevenueIdr: dailySalesRollups.netRevenueIdr,
      cogsIdr: dailySalesRollups.cogsIdr,
      txCount: dailySalesRollups.txCount
    })
    .from(dailySalesRollups)
    .innerJoin(products, eq(dailySalesRollups.productId, products.id))
    .where(
      and(
        eq(dailySalesRollups.workspaceId, workspaceId),
        gte(dailySalesRollups.businessDate, fromDate)
      )
    )
    .orderBy(desc(dailySalesRollups.businessDate))
    .limit(limit)
}
