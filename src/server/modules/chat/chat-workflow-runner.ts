import 'server-only'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AppDatabase } from '@/server/db/client'
import { getLogger } from '@/server/logging/logger'
import { resolveWorkspaceAccess } from '@/server/modules/auth/auth.service'
import {
  WORKFLOW_ACTION_LABELS,
  workflowActionConfigSchema,
  workflowConditionSchema,
  type ChatWorkflowActionValue,
  type WorkflowActionConfig,
  type WorkflowConditionConfig
} from '@/shared/chat-schemas'
import { formatIdr } from '@/shared/format'
import type { Permission } from '@/shared/permissions'
import { resolveAssistantReply } from './chat-actions'
import { loadChatStoreContext, type ChatStoreContext } from './chat-context'
import { isWorkspaceKillSwitchActive } from './chat.repository'
import type { WorkflowRunResultDto } from './chat.types'
import {
  hasRequiredWorkflowPermissions,
  resolveWorkflowNotificationAudience
} from './chat-workflow-permissions'
import { getLocalClock, isWithinQuietHours, isWorkflowDue } from './chat-workflow-schedule'
import { isShiftWorkflowAction, runShiftWorkflowAction } from './chat-workflow-shift'
import {
  buildWorkflowProposalDrafts,
  evaluateEventWorkflowTrigger,
  isEventWorkflowTrigger
} from './chat-workflow-triggers'
import { listActiveWorkflowsForCron, recordWorkflowRunBatch } from './chat-workflows.repository'

export { isWithinQuietHours, isWorkflowDue }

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
    createdBy: string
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
  const reminding = actionConfig.executionMode === 'remind'
  const run = (actionType: ChatWorkflowActionValue) =>
    reminding && isShiftWorkflowAction(actionType)
      ? Promise.resolve(
          `Pengingat: saatnya ${WORKFLOW_ACTION_LABELS[actionType].toLowerCase()} di ${ctx.workspaceName}.`
        )
      : isShiftWorkflowAction(actionType)
        ? runShiftWorkflowAction({
            db: params.db,
            bindings: params.bindings,
            workspaceId: params.workspaceId,
            userId: params.actorId ?? params.workflow.createdBy,
            actionType,
            openingCashIdr: actionConfig.openingCashIdr ?? 0,
            requestId: params.requestId
          })
        : runSingleWorkflowAction({
            actionType,
            condition,
            actionConfig,
            ctx,
            bindings: params.bindings
          })
  const primarySummary = await run(params.workflow.actionType)
  const secondarySummary =
    actionConfig.secondaryActionType &&
    actionConfig.secondaryActionType !== params.workflow.actionType
      ? await run(actionConfig.secondaryActionType)
      : null
  const proposalResult =
    !reminding &&
    (params.workflow.actionType === 'restock_draft' ||
      params.workflow.actionType === 'promo_suggest')
      ? await buildWorkflowProposalDrafts(params.db, {
          workspaceId: params.workspaceId,
          workflowId: params.workflow.id,
          workflowName: params.workflow.name,
          actionType: params.workflow.actionType,
          actionConfig,
          now: params.now
        })
      : { drafts: [], summarySuffix: '' }
  const baseSummary = secondarySummary ? `${primarySummary}\n${secondarySummary}` : primarySummary
  const summary = `${baseSummary}${proposalResult.summarySuffix}`

  const notificationId =
    reminding || actionConfig.outputChannel === 'notification' ? crypto.randomUUID() : null
  const audience = resolveWorkflowNotificationAudience({
    actionType: params.workflow.actionType,
    secondaryActionType: actionConfig.secondaryActionType,
    creatorUserId: params.actorId ?? params.workflow.createdBy
  })
  await recordWorkflowRunBatch(params.db, {
    workspaceId: params.workspaceId,
    workflowId: params.workflow.id,
    workflowName: params.workflow.name,
    summary,
    notificationId,
    recipientUserId: audience.recipientUserId,
    permissionScope: audience.permissionScope,
    proposals: proposalResult.drafts,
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
    const clock = getLocalClock(now, wf.timezone)
    if (isWithinQuietHours(clock, condition.quietHoursStart, condition.quietHoursEnd)) continue
    const due = isEventWorkflowTrigger(wf.triggerType)
      ? await evaluateEventWorkflowTrigger(db, {
          workspaceId: wf.workspaceId,
          triggerType: wf.triggerType,
          condition,
          lastRunAt: wf.lastRunAt,
          timezone: wf.timezone,
          now
        })
      : isWorkflowDue({
          triggerType: wf.triggerType,
          condition,
          lastRunAt: wf.lastRunAt,
          timezone: wf.timezone,
          now
        })
    if (!due) continue
    try {
      if (await isWorkspaceKillSwitchActive(db, wf.workspaceId)) continue
      const creatorAccess = await resolveWorkspaceAccess({
        db,
        userId: wf.createdBy,
        workspaceId: wf.workspaceId
      })
      if (!creatorAccess || creatorAccess.workspaceStatus !== 'active') continue
      const actionConfig = parseWorkflowActionConfig(wf.actionConfigJson)
      if (
        !hasRequiredWorkflowPermissions(
          creatorAccess.effectivePermissions,
          wf.triggerType,
          wf.actionType,
          actionConfig.secondaryActionType
        )
      ) {
        continue
      }
      await executeWorkflowNow({
        db,
        bindings,
        workspaceId: wf.workspaceId,
        workflow: wf,
        actorId: wf.createdBy,
        actorRole: creatorAccess.roleSlug,
        roleName: creatorAccess.roleName,
        permissions: creatorAccess.effectivePermissions,
        now
      })
      executedCount += 1
    } catch (error) {
      getLogger().warn({ err: error, workflowId: wf.id }, 'Eksekusi cron workflow gagal')
    }
  }
  return executedCount
}
