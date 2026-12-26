import 'server-only'
import { formatBusinessDate } from '@/server/api/module-helpers'
import { addDaysToDateKey, combineImpactBps, eventsOnDate } from '@/shared/calendar-dates'
import type { ProductItemType, ProductUnit } from '@/shared/enums'
import {
  computeDeterministicForecasts,
  type ComputedForecastRow,
  type ForecastCalendarInput,
  type ForecastRollupInput
} from './forecast-engine'
import type {
  BusyDayDto,
  MenuOutlookDto,
  PurchasePlanDto,
  PurchasePlanItemDto
} from './forecast.types'

const HORIZON_DAYS = 14
const DEFAULT_LEAD_DAYS = 2

export type PlanProductInput = {
  id: string
  name: string
  unit: ProductUnit
  itemType: ProductItemType
  stockQty: number
  minStockThreshold: number
  maxStockThreshold: number | null
}

export type PlanRecipeInput = { productId: string; ingredientId: string; qtyRequired: number }

export type PlanSupply = {
  supplierId: string
  supplierName: string
  leadTimeDays: number
  unitCostIdr: number
}

type PlanParams = {
  now: Date
  timezone: string
  products: readonly PlanProductInput[]
  recipes: readonly PlanRecipeInput[]
  rollups: ForecastRollupInput[]
  calendarEvents: ForecastCalendarInput[]
  supply: ReadonlyMap<string, PlanSupply>
  openOrders: ReadonlyMap<string, number>
}

function collectDailyDemand(
  rows: readonly ComputedForecastRow[],
  recipes: readonly PlanRecipeInput[]
): Map<string, number[]> {
  const perMenu = new Map<string, number[]>()
  for (const row of rows) {
    const days = perMenu.get(row.productId) ?? []
    days.push(row.predictedUnits)
    perMenu.set(row.productId, days)
  }
  const demand = new Map<string, number[]>()
  const add = (productId: string, days: readonly number[], perUnit: number) => {
    const total = demand.get(productId) ?? Array.from({ length: HORIZON_DAYS }, () => 0)
    demand.set(
      productId,
      total.map((value, index) => value + (days[index] ?? 0) * perUnit)
    )
  }
  const withRecipe = new Set(recipes.map((recipe) => recipe.productId))
  for (const [productId, days] of perMenu) {
    if (!withRecipe.has(productId)) add(productId, days, 1)
  }
  for (const recipe of recipes) {
    add(recipe.ingredientId, perMenu.get(recipe.productId) ?? [], recipe.qtyRequired)
  }
  return demand
}

function daysSinceFirstSale(params: PlanParams, today: string): Map<string, number> {
  const firstSale = new Map<string, string>()
  const note = (productId: string, date: string) => {
    const known = firstSale.get(productId)
    if (!known || date < known) firstSale.set(productId, date)
  }
  for (const row of params.rollups) note(row.productId, row.businessDate)
  for (const recipe of params.recipes) {
    const menuDate = firstSale.get(recipe.productId)
    if (menuDate) note(recipe.ingredientId, menuDate)
  }
  const todayMs = Date.parse(`${today}T00:00:00Z`)
  return new Map(
    [...firstSale].map(([productId, date]) => [
      productId,
      Math.round((todayMs - Date.parse(`${date}T00:00:00Z`)) / 86_400_000)
    ])
  )
}

function findRunOutDate(stockQty: number, days: readonly number[], today: string): string | null {
  let used = 0
  for (const [index, qty] of days.entries()) {
    used += qty
    if (used > stockQty) return addDaysToDateKey(today, index + 1)
  }
  return null
}

function planItem(
  product: PlanProductInput,
  days: readonly number[],
  salesDays: number,
  today: string,
  params: PlanParams
): PurchasePlanItemDto | null {
  const runOutDate = findRunOutDate(product.stockQty, days, today)
  const isLow = product.stockQty <= product.minStockThreshold
  if (!runOutDate && !isLow) return null

  const openOrderQty = params.openOrders.get(product.id) ?? 0
  const totalDemand = days.reduce((sum, qty) => sum + qty, 0)
  const { minStockThreshold: min, maxStockThreshold: max, stockQty } = product
  const target = totalDemand > 0 ? totalDemand + min : (max ?? min * 2)
  const capped = max === null ? target : Math.min(target, max)
  const suggestedQty = Math.ceil(capped - stockQty - openOrderQty)
  if (suggestedQty <= 0) return null

  const supply = params.supply.get(product.id)
  const leadTimeDays = supply?.leadTimeDays ?? DEFAULT_LEAD_DAYS
  const deadline = runOutDate ? addDaysToDateKey(runOutDate, -leadTimeDays) : today
  return {
    productId: product.id,
    name: product.name,
    unit: product.unit,
    stockQty,
    runOutDate,
    orderByDate: isLow || deadline < today ? today : deadline,
    suggestedQty,
    openOrderQty,
    leadTimeDays,
    supplierId: supply?.supplierId ?? null,
    supplierName: supply?.supplierName ?? null,
    unitCostIdr: supply?.unitCostIdr ?? null,
    dailyDemand: Math.round((totalDemand / HORIZON_DAYS) * 10) / 10,
    salesDays
  }
}

function listBusyDays(events: ForecastCalendarInput[], today: string): BusyDayDto[] {
  return Array.from({ length: HORIZON_DAYS + 1 }, (_, offset) => addDaysToDateKey(today, offset))
    .map((date) => ({ date, events: eventsOnDate(events, date) }))
    .filter((day) => day.events.length > 0)
    .map((day) => ({
      date: day.date,
      titles: day.events.map((event) => event.title),
      upliftPercent: Math.round((combineImpactBps(day.events) - 10000) / 100)
    }))
}

function listMenuOutlook(rows: readonly ComputedForecastRow[]): MenuOutlookDto[] {
  const menus = new Map<string, number[]>()
  const names = new Map<string, string>()
  for (const row of rows) {
    names.set(row.productId, row.productName)
    menus.set(row.productId, [...(menus.get(row.productId) ?? []), row.predictedUnits])
  }
  return [...menus]
    .map(([productId, days]) => ({
      productId,
      name: names.get(productId) ?? '',
      tomorrowUnits: days[0] ?? 0,
      weekUnits: days.slice(0, 7).reduce((sum, qty) => sum + qty, 0)
    }))
    .filter((menu) => menu.weekUnits > 0)
    .sort((a, b) => b.weekUnits - a.weekUnits || a.name.localeCompare(b.name))
}

export function computePurchasePlan(params: PlanParams): PurchasePlanDto {
  const today = formatBusinessDate(params.now, params.timezone)
  const forecasts = computeDeterministicForecasts({
    products: params.products.filter((product) => product.itemType === 'finished_good'),
    rollups: params.rollups,
    calendarEvents: params.calendarEvents,
    horizonDays: HORIZON_DAYS,
    horizonType: 'daily',
    timezone: params.timezone,
    now: params.now
  })
  const demand = collectDailyDemand(forecasts, params.recipes)
  const withRecipe = new Set(params.recipes.map((recipe) => recipe.productId))
  const salesDays = daysSinceFirstSale(params, today)
  const items = params.products
    .filter((product) => !withRecipe.has(product.id))
    .map((product) =>
      planItem(product, demand.get(product.id) ?? [], salesDays.get(product.id) ?? 0, today, params)
    )
    .filter((item): item is PurchasePlanItemDto => item !== null)
    .sort((a, b) => a.orderByDate.localeCompare(b.orderByDate) || a.name.localeCompare(b.name))

  return {
    today,
    hasSalesData: params.rollups.length > 0,
    items,
    busyDays: listBusyDays(params.calendarEvents, today),
    menus: listMenuOutlook(forecasts)
  }
}
