import 'server-only'
import { ForbiddenError } from '@/server/api/errors'
import type { ChatWorkflowActionValue, ChatWorkflowTriggerValue } from '@/shared/chat-schemas'
import { hasPermission, type Permission } from '@/shared/permissions'

export const WORKFLOW_ACTION_PERMISSION: Record<ChatWorkflowActionValue, Permission> = {
  stock_check: 'products:read',
  restock_draft: 'products:read',
  sales_recap: 'forecast:read',
  promo_suggest: 'promos:read',
  cashflow_recap: 'cashflow:read',
  dormant_customer_nudge: 'customers:read',
  open_shift: 'pos:shift',
  close_shift: 'pos:shift',
  custom_prompt: 'ai:read'
}

export const WORKFLOW_TRIGGER_PERMISSION: Partial<Record<ChatWorkflowTriggerValue, Permission>> = {
  low_stock: 'products:read',
  shift_closed: 'pos:shift',
  expense_spike: 'cashflow:read',
  sales_below_target: 'forecast:read'
}

export function getRequiredWorkflowPermissions(
  triggerType: ChatWorkflowTriggerValue,
  actionType: ChatWorkflowActionValue,
  secondaryActionType?: ChatWorkflowActionValue | null
): Permission[] {
  const required = new Set<Permission>(['ai:read'])
  const triggerPerm = WORKFLOW_TRIGGER_PERMISSION[triggerType]
  if (triggerPerm) required.add(triggerPerm)
  required.add(WORKFLOW_ACTION_PERMISSION[actionType])
  if (secondaryActionType) {
    required.add(WORKFLOW_ACTION_PERMISSION[secondaryActionType])
  }
  return Array.from(required)
}

export function hasRequiredWorkflowPermissions(
  actorPermissions: readonly Permission[],
  triggerType: ChatWorkflowTriggerValue,
  actionType: ChatWorkflowActionValue,
  secondaryActionType?: ChatWorkflowActionValue | null
): boolean {
  return getRequiredWorkflowPermissions(triggerType, actionType, secondaryActionType).every(
    (perm) => hasPermission(actorPermissions, perm)
  )
}

export function assertWorkflowPermissions(
  actorPermissions: readonly Permission[],
  triggerType: ChatWorkflowTriggerValue,
  actionType: ChatWorkflowActionValue,
  secondaryActionType?: ChatWorkflowActionValue | null
): void {
  if (
    !hasRequiredWorkflowPermissions(actorPermissions, triggerType, actionType, secondaryActionType)
  ) {
    throw new ForbiddenError(
      'Jabatanmu belum memiliki izin untuk data yang dipakai alur otomatis ini',
      'WORKFLOW_PERMISSION_DENIED'
    )
  }
}

export function resolveWorkflowNotificationAudience(params: {
  actionType: ChatWorkflowActionValue
  secondaryActionType?: ChatWorkflowActionValue | null
  creatorUserId: string
}): { recipientUserId: string | null; permissionScope: Permission } {
  const primaryPerm = WORKFLOW_ACTION_PERMISSION[params.actionType]
  const secondaryPerm = params.secondaryActionType
    ? WORKFLOW_ACTION_PERMISSION[params.secondaryActionType]
    : null
  const isCustomOrMixed =
    params.actionType === 'custom_prompt' ||
    params.secondaryActionType === 'custom_prompt' ||
    (secondaryPerm !== null && secondaryPerm !== primaryPerm)

  if (isCustomOrMixed) {
    return {
      recipientUserId: params.creatorUserId,
      permissionScope: primaryPerm
    }
  }
  return {
    recipientUserId: null,
    permissionScope: primaryPerm
  }
}
