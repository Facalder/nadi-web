import 'server-only'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AppDatabase } from '@/server/db/client'
import { getLogger } from '@/server/logging/logger'
import {
  workflowActionConfigSchema,
  workflowConditionSchema,
  type ChatWorkflowActionValue,
  type ChatWorkflowTriggerValue,
  type WorkflowActionConfig,
  type WorkflowConditionConfig
} from '@/shared/chat-schemas'
import { formatIdr } from '@/shared/format'
import { APP_PERMISSIONS, type Permission } from '@/shared/permissions'
import { resolveAssistantReply } from './chat-actions'
import { loadChatStoreContext, type ChatStoreContext } from './chat-context'
import { isWorkspaceKillSwitchActive } from './chat.repository'
import type { WorkflowRunResultDto } from './chat.types'
import { listActiveWorkflowsForCron, recordWorkflowRunBatch } from './chat-workflows.repository'

const DEFAULT_ACTION_CONFIG: WorkflowActionConfig = {
  outputChannel: 'notification',
  notificationSeverity: 'info'
}

export function parseWorkflowCondition(raw: string): WorkflowConditionConfig {
  try {
    const parsed = workflowConditionSchema.safeParse(JSON.parse(raw))
    return parsed.success ? parsed.data : {}
  } catch {
    return {}
  }
}

export function parseWorkflowActionConfig(raw: string): WorkflowActionConfig {
  try {
    const parsed = workflowActionConfigSchema.safeParse(JSON.parse(raw))
    return parsed.success ? parsed.data : DEFAULT_ACTION_CONFIG
  } catch {
    return DEFAULT_ACTION_CONFIG
  }
}

function getLocalClock(now: Date, timezone: string): { hour: number; minute: number; day: number } {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone || 'Asia/Jakarta',
    hour12: false,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit'
  })
  const parts = formatter.formatToParts(now)
  const dayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6
  }
  const weekday = parts.find((p) => p.type === 'weekday')?.value ?? 'Mon'
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0') % 24
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0')
  return { hour, minute, day: dayMap[weekday] ?? 1 }
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return (h ?? 0) * 60 + (m ?? 0)
}

export function isWithinQuietHours(
  clock: { hour: number; minute: number },
  start?: string,
  end?: string
): boolean {
  if (!start || !end) return false
  const nowMin = clock.hour * 60 + clock.minute
  const startMin = toMinutes(start)
  const endMin = toMinutes(end)
  if (startMin === endMin) return false
  return startMin < endMin
    ? nowMin >= startMin && nowMin < endMin
    : nowMin >= startMin || nowMin < endMin
}

export function isWorkflowDue(params: {
  triggerType: ChatWorkflowTriggerValue
  condition: WorkflowConditionConfig
  lastRunAt: Date | null
  timezone: string
  now: Date
}): boolean {
  const clock = getLocalClock(params.now, params.timezone)
  if (isWithinQuietHours(clock, params.condition.quietHoursStart, params.condition.quietHoursEnd)) {
    return false
  }
  const cooldownHours =
    params.triggerType === 'interval'
      ? (params.condition.intervalHours ?? 6)
      : (params.condition.cooldownHours ?? 6)
  if (params.lastRunAt) {
    const elapsedMs = params.now.getTime() - params.lastRunAt.getTime()
    if (elapsedMs < cooldownHours * 3_600_000) return false
  }
  if (params.triggerType === 'interval') return true
  if (params.triggerType === 'daily_morning') return clock.hour === 8
  if (params.triggerType === 'daily_evening') return clock.hour === 17
  if (params.triggerType === 'weekly_friday') return clock.day === 5 && clock.hour === 16
  if (params.triggerType === 'custom_schedule') {
    const days = params.condition.daysOfWeek
    if (days && days.length > 0 && !days.includes(clock.day)) return false
    const [targetHour] = (params.condition.scheduleTime ?? '08:00').split(':').map(Number)
    return clock.hour === targetHour
  }
  return false
}

async function runSingleWorkflowAction(params: {
  actionType: ChatWorkflowActionValue
  condition: WorkflowConditionConfig
  actionConfig: WorkflowActionConfig
  ctx: ChatStoreContext
  bindings: RuntimeBindings
}): Promise<string> {
  const { actionType, condition, actionConfig, ctx, bindings } = params
  const catFilter = condition.categoryFilter?.trim().toLowerCase()
  const scopedProducts = catFilter
    ? ctx.products.filter((p) => p.category.toLowerCase().includes(catFilter))
    : ctx.products
  const buffer = condition.stockBufferMultiplier ?? 1
  const lowStock = scopedProducts.filter((p) => p.stockQty <= p.minStockThreshold * buffer)

  if (actionType === 'custom_prompt' && actionConfig.customPrompt?.trim()) {
    const resolved = await resolveAssistantReply(
      actionConfig.customPrompt.trim(),
      ctx.roleName,
      ctx,
      bindings
    )
    return resolved.reply
  }
  if (actionType === 'stock_check' || actionType === 'restock_draft') {
    const scopeLabel = catFilter ? ` kategori "${condition.categoryFilter}"` : ''
    if (lowStock.length === 0) {
      return `Semua ${scopedProducts.length} menu dan bahan${scopeLabel} di ${ctx.workspaceName} masih aman.`
    }
    const items = lowStock
      .slice(0, 5)
      .map((p) => `${p.name} (sisa ${p.stockQty})`)
      .join(', ')
    return `Ada ${lowStock.length} stok menipis${scopeLabel} di ${ctx.workspaceName}: ${items}. Segera siapkan belanja stok.`
  }
  if (actionType === 'cashflow_recap') {
    const expense = ctx.expense7dIdr ?? 0
    const thresholdNote =
      condition.thresholdAmountIdr && expense > condition.thresholdAmountIdr
        ? ` Melebihi batas ${formatIdr(condition.thresholdAmountIdr)}.`
        : ''
    return `Pengeluaran 7 hari terakhir di ${ctx.workspaceName}: ${formatIdr(expense)}.${thresholdNote}`
  }
  if (actionType === 'promo_suggest') {
    const maxDisc = actionConfig.maxDiscountPercent ?? 10
    const days = actionConfig.promoDurationDays ?? 7
    return `Rekomendasi promo otomatis untuk ${ctx.workspaceName}: diskon ringan hingga ${maxDisc}% selama ${days} hari.`
  }
  if (actionType === 'dormant_customer_nudge') {
    return `Tercatat ${ctx.customerCount ?? 0} pelanggan di ${ctx.workspaceName}. Tinjau pelanggan lama di halaman Pelanggan untuk mengirim sapaan.`
  }
  const todayRev = ctx.revenueTodayIdr ?? 0
  const targetNote =
    condition.thresholdAmountIdr && todayRev < condition.thresholdAmountIdr
      ? ` Masih di bawah target ${formatIdr(condition.thresholdAmountIdr)}.`
      : ''
  return `Ringkasan ${ctx.workspaceName}: omzet hari ini ${formatIdr(todayRev)}, 7 hari terakhir ${formatIdr(ctx.revenue7dIdr ?? 0)}, ${lowStock.length} stok menipis.${targetNote}`
}

export async function executeWorkflowNow(params: {
  db: AppDatabase
  bindings: RuntimeBindings
  workspaceId: string
  workflow: {
    id: string
    name: string
    actionType: ChatWorkflowActionValue
    conditionJson: string
    actionConfigJson: string
  }
  actorId: string | null
  actorRole: string
  roleName: string
  permissions: readonly Permission[]
  requestId?: string
  now: Date
}): Promise<WorkflowRunResultDto> {
  const condition = parseWorkflowCondition(params.workflow.conditionJson)
  const actionConfig = parseWorkflowActionConfig(params.workflow.actionConfigJson)
  const ctx = await loadChatStoreContext(
    params.db,
    params.workspaceId,
    params.roleName,
    params.permissions,
    params.now
  )
  const primarySummary = await runSingleWorkflowAction({
    actionType: params.workflow.actionType,
    condition,
    actionConfig,
    ctx,
    bindings: params.bindings
  })
  const secondarySummary =
    actionConfig.secondaryActionType &&
    actionConfig.secondaryActionType !== params.workflow.actionType
      ? await runSingleWorkflowAction({
          actionType: actionConfig.secondaryActionType,
          condition,
          actionConfig,
          ctx,
          bindings: params.bindings
        })
      : null
  const summary = secondarySummary ? `${primarySummary}\n${secondarySummary}` : primarySummary

  const notificationId = actionConfig.outputChannel === 'notification' ? crypto.randomUUID() : null
  await recordWorkflowRunBatch(params.db, {
    workspaceId: params.workspaceId,
    workflowId: params.workflow.id,
    workflowName: params.workflow.name,
    summary,
    notificationId,
    severity: actionConfig.notificationSeverity,
    actorId: params.actorId,
    actorRole: params.actorRole,
    requestId: params.requestId,
    now: params.now
  })
  return {
    workflowId: params.workflow.id,
    workflowName: params.workflow.name,
    summary,
    executedAt: params.now.toISOString(),
    outputChannel: actionConfig.outputChannel,
    notificationId
  }
}

export async function runDueWorkflowsForCron(
  db: AppDatabase,
  bindings: RuntimeBindings,
  now: Date
): Promise<number> {
  const active = await listActiveWorkflowsForCron(db, 50)
  let executedCount = 0
  for (const wf of active) {
    const condition = parseWorkflowCondition(wf.conditionJson)
    if (
      !isWorkflowDue({
        triggerType: wf.triggerType,
        condition,
        lastRunAt: wf.lastRunAt,
        timezone: wf.timezone,
        now
      })
    ) {
      continue
    }
    try {
      if (await isWorkspaceKillSwitchActive(db, wf.workspaceId)) continue
      await executeWorkflowNow({
        db,
        bindings,
        workspaceId: wf.workspaceId,
        workflow: wf,
        actorId: null,
        actorRole: 'system_cron',
        roleName: 'Pemilik',
        permissions: APP_PERMISSIONS,
        now
      })
      executedCount += 1
    } catch (error) {
      getLogger().warn({ err: error, workflowId: wf.id }, 'Eksekusi cron workflow gagal')
    }
  }
  return executedCount
}
