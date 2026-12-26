import 'server-only'
import { and, asc, desc, eq, gte, isNull, lt, lte, or, sum } from 'drizzle-orm'
import type { BatchItem } from 'drizzle-orm/batch'
import type { AppDatabase } from '@/server/db/client'
import { availableQtySql } from '@/server/db/recipe-stock'
import {
  businessCalendarEvents,
  dailySalesRollups,
  demandForecasts,
  products,
  workspaces
} from '@/server/db/schema'
import type { ForecastHorizonType, ForecastMethod } from '@/shared/enums'
import { visibleToWorkspace } from './forecast-calendar-queries'

const D1_MAX_BOUND_PARAMS = 100
const FORECAST_COLUMNS = 14
const FORECAST_ROWS_PER_INSERT = Math.floor(D1_MAX_BOUND_PARAMS / FORECAST_COLUMNS)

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
        stockQty: availableQtySql,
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
        workspaceId: businessCalendarEvents.workspaceId,
        eventDate: businessCalendarEvents.eventDate,
        title: businessCalendarEvents.title,
        eventCategory: businessCalendarEvents.eventCategory,
        impactWeightBps: businessCalendarEvents.impactWeightBps,
        isRecurringMonthly: businessCalendarEvents.isRecurringMonthly
      })
      .from(businessCalendarEvents)
      .where(and(visibleToWorkspace(workspaceId), isNull(businessCalendarEvents.deletedAt)))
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
  const statements: BatchItem<'sqlite'>[] = []
  for (let start = 0; start < params.rows.length; start += FORECAST_ROWS_PER_INSERT) {
    statements.push(
      db.insert(demandForecasts).values(
        params.rows.slice(start, start + FORECAST_ROWS_PER_INSERT).map((row) => ({
          ...row,
          workspaceId: params.workspaceId,
          forecastBatchId: params.forecastBatchId,
          createdAt: params.now
        }))
      )
    )
  }
  await db.batch(statements as [BatchItem<'sqlite'>, ...BatchItem<'sqlite'>[]])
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
  fromDate: string
) {
  return db
    .select({
      businessDate: dailySalesRollups.businessDate,
      unitsSold: sum(dailySalesRollups.unitsSold).mapWith(Number),
      netRevenueIdr: sum(dailySalesRollups.netRevenueIdr).mapWith(Number)
    })
    .from(dailySalesRollups)
    .where(
      and(
        eq(dailySalesRollups.workspaceId, workspaceId),
        gte(dailySalesRollups.businessDate, fromDate)
      )
    )
    .groupBy(dailySalesRollups.businessDate)
    .orderBy(desc(dailySalesRollups.businessDate))
}
