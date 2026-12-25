import 'server-only'
import {
  buildCursorPage,
  bumpModuleCache,
  decodeTimestampCursor,
  formatBusinessDate,
  requireActiveWorkspace,
  requireDb,
  resolvePageLimit
} from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AppDatabase } from '@/server/db/client'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import type { CursorPage } from '@/shared/api-contract'
import { addDaysToDateKey } from '@/shared/calendar-dates'
import { computeDeterministicForecasts } from './forecast-engine'
import {
  insertForecastsBatch,
  listDailyRollupsSummary,
  listForecastsCursor,
  loadForecastInputs
} from './forecast.repository'
import type {
  DailyRollupSummaryDto,
  DemandForecastDto,
  GenerateForecastInput,
  GenerateForecastResultDto,
  ListForecastsQuery
} from './forecast.types'

type ForecastRow = Awaited<ReturnType<typeof listForecastsCursor>>[number]

function parseFactorsSafe(raw: string) {
  try {
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed)
      ? (parsed as Array<{ title: string; eventCategory: string; impactWeightBps: number }>)
      : []
  } catch {
    return []
  }
}

function mapForecastDto(row: ForecastRow): DemandForecastDto {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    forecastBatchId: row.forecastBatchId,
    productId: row.productId,
    productName: row.productName,
    targetDate: row.targetDate,
    horizonType: row.horizonType,
    predictedUnits: row.predictedUnits,
    lowerBoundUnits: row.lowerBoundUnits,
    upperBoundUnits: row.upperBoundUnits,
    stockoutRiskScore: row.stockoutRiskScore,
    overstockRiskScore: row.overstockRiskScore,
    calendarFactors: parseFactorsSafe(row.calendarFactorsJson),
    method: row.method,
    createdAt: row.createdAt.toISOString()
  }
}

export async function generateWorkspaceForecastCore(
  db: AppDatabase,
  workspaceId: string,
  input: GenerateForecastInput,
  now = new Date()
): Promise<GenerateForecastResultDto> {
  const horizonDays = input.horizonDays ?? 7
  const horizonType = input.horizonType ?? 'daily'
  const fromRollupDate = addDaysToDateKey(formatBusinessDate(now, 'Asia/Jakarta'), -28)
  const ctx = await loadForecastInputs(db, workspaceId, fromRollupDate)

  const computed = computeDeterministicForecasts({
    products: ctx.products,
    rollups: ctx.rollups,
    calendarEvents: ctx.calendarEvents,
    horizonDays,
    horizonType,
    timezone: ctx.timezone,
    now
  })

  const forecastBatchId = crypto.randomUUID()
  const rowsToInsert = computed.map((item) => ({
    id: crypto.randomUUID(),
    productId: item.productId,
    targetDate: item.targetDate,
    horizonType: item.horizonType,
    predictedUnits: item.predictedUnits,
    lowerBoundUnits: item.lowerBoundUnits,
    upperBoundUnits: item.upperBoundUnits,
    stockoutRiskScore: item.stockoutRiskScore,
    overstockRiskScore: item.overstockRiskScore,
    calendarFactorsJson: JSON.stringify(item.calendarFactors),
    method: item.method
  }))

  await insertForecastsBatch(db, { workspaceId, forecastBatchId, rows: rowsToInsert, now })

  const dtoItems: DemandForecastDto[] = computed.map((item, idx) => ({
    id: rowsToInsert[idx].id,
    workspaceId,
    forecastBatchId,
    productId: item.productId,
    productName: item.productName,
    targetDate: item.targetDate,
    horizonType: item.horizonType,
    predictedUnits: item.predictedUnits,
    lowerBoundUnits: item.lowerBoundUnits,
    upperBoundUnits: item.upperBoundUnits,
    stockoutRiskScore: item.stockoutRiskScore,
    overstockRiskScore: item.overstockRiskScore,
    calendarFactors: item.calendarFactors,
    method: item.method,
    createdAt: now.toISOString()
  }))

  return {
    forecastBatchId,
    generatedCount: dtoItems.length,
    highStockoutRiskCount: dtoItems.filter((item) => item.stockoutRiskScore >= 70).length,
    items: dtoItems
  }
}

export async function generateWorkspaceForecasts(
  actor: AuthActor,
  input: GenerateForecastInput,
  bindings: RuntimeBindings
): Promise<GenerateForecastResultDto> {
  const workspace = requireActiveWorkspace(actor)
  const result = await generateWorkspaceForecastCore(
    requireDb(bindings),
    workspace.workspaceId,
    input
  )
  await bumpModuleCache('forecast', bindings)
  return result
}

export async function listWorkspaceForecasts(
  actor: AuthActor,
  query: ListForecastsQuery,
  bindings: RuntimeBindings
): Promise<CursorPage<DemandForecastDto>> {
  const workspace = requireActiveWorkspace(actor)
  const limit = resolvePageLimit(query.limit, bindings)
  const cursor = query.cursor ? decodeTimestampCursor(query.cursor) : null
  const rows = await listForecastsCursor(requireDb(bindings), {
    workspaceId: workspace.workspaceId,
    fromDate: query.fromDate,
    toDate: query.toDate,
    minStockoutRisk: query.minStockoutRisk,
    cursorCreatedAt: cursor?.timestamp,
    cursorId: cursor?.id,
    limit
  })
  const page = buildCursorPage(rows, limit, (row) => ({ timestamp: row.createdAt, id: row.id }))
  return { ...page, items: page.items.map(mapForecastDto) }
}

export async function listWorkspaceRollups(
  actor: AuthActor,
  days: number,
  bindings: RuntimeBindings
): Promise<DailyRollupSummaryDto[]> {
  const workspace = requireActiveWorkspace(actor)
  const fromDate = addDaysToDateKey(formatBusinessDate(new Date(), 'Asia/Jakarta'), -days)
  return listDailyRollupsSummary(requireDb(bindings), workspace.workspaceId, fromDate)
}
