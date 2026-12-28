import 'server-only'
import type { PurchasePlanDto } from '@/server/modules/forecast/forecast.types'
import { formatDateId, formatNumberId, PRODUCT_UNIT_LABELS } from '@/shared/format'

const PROMPT_MENU_LIMIT = 15
const PROMPT_ITEM_LIMIT = 15
const FORECAST_QUESTION =
  /\b(ramai|rame|perkiraan|perkirakan|prediksi|kapan habis|habis kapan|perlu dibeli|harus dibeli|besok)\b/

export function summarizeOutlook(plan: PurchasePlanDto) {
  return {
    today: plan.today,
    hasSalesData: plan.hasSalesData,
    tomorrowTotalUnits: plan.menus.reduce((sum, menu) => sum + menu.tomorrowUnits, 0),
    weekTotalUnits: plan.menus.reduce((sum, menu) => sum + menu.weekUnits, 0),
    menus: plan.menus.slice(0, PROMPT_MENU_LIMIT).map((menu) => ({
      name: menu.name,
      tomorrowUnits: menu.tomorrowUnits,
      weekUnits: menu.weekUnits
    })),
    needToBuy: plan.items.slice(0, PROMPT_ITEM_LIMIT).map((item) => ({
      name: item.name,
      unit: item.unit,
      stockQty: item.stockQty,
      runOutDate: item.runOutDate,
      orderByDate: item.orderByDate,
      suggestedQty: item.suggestedQty,
      supplierName: item.supplierName
    })),
    busyDays: plan.busyDays,
    errorPercent: plan.backtest?.modelWmape ?? null
  }
}

export function isForecastQuestion(message: string): boolean {
  return FORECAST_QUESTION.test(message.toLowerCase())
}

export function buildForecastReply(plan: PurchasePlanDto, workspaceName: string) {
  const followups = ['Menu apa yang paling laku minggu ini?', 'Cek stok yang hampir habis']
  const buy = plan.items
    .slice(0, 5)
    .map(
      (item) =>
        `- ${item.name}: beli ${formatNumberId(item.suggestedQty)} ${PRODUCT_UNIT_LABELS[item.unit]}, paling lambat ${formatDateId(item.orderByDate)}`
    )
  const busy = plan.busyDays
    .slice(0, 3)
    .map((day) => `- ${formatDateId(day.date)}: ${day.titles.join(', ')}`)
  const totals = summarizeOutlook(plan)
  const lines = [
    plan.menus.length > 0
      ? `Perkiraan ${workspaceName}: besok sekitar ${formatNumberId(totals.tomorrowTotalUnits)} porsi, 7 hari ke depan sekitar ${formatNumberId(totals.weekTotalUnits)} porsi.`
      : `Belum ada cukup penjualan di ${workspaceName} untuk memperkirakan jumlah porsi.`,
    ...plan.menus.slice(0, 5).map((menu) => `- ${menu.name}: besok ${menu.tomorrowUnits} porsi`),
    ...(buy.length > 0 ? ['', 'Yang perlu dibeli:', ...buy] : []),
    ...(busy.length > 0 ? ['', 'Hari yang perlu disiapkan:', ...busy] : [])
  ]
  return { matched: true, reply: lines.join('\n'), followups }
}
