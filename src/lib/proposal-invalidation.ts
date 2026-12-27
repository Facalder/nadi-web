import type { QueryClient } from '@tanstack/react-query'
import type { AiActionType } from '@/shared/enums'

const ALWAYS = ['approvals', 'chat', 'notifications', 'overview'] as const

const BY_ACTION: Record<AiActionType, readonly string[]> = {
  price_change_apply: ['catalog', 'pos'],
  stock_adjustment_apply: ['catalog', 'pos'],
  promo_activate: ['catalog', 'pos'],
  promo_draft: ['catalog', 'pos'],
  bundle_draft: ['catalog', 'pos'],
  po_issue: ['catalog', 'finance'],
  po_draft: ['catalog', 'finance'],
  customer_blast_simulate: ['customers'],
  customer_followup_draft: ['customers'],
  customer_create: ['customers'],
  expense_categorization: ['finance'],
  cashflow_create: ['finance'],
  starter_data_seed: ['catalog', 'pos'],
  catalog_batch_apply: ['catalog', 'pos'],
  role_create: ['team'],
  calendar_event_create: ['planning']
}

const ALL_MODULES = [...new Set(Object.values(BY_ACTION).flat())]

export function invalidateAfterDecision(
  queryClient: QueryClient,
  actionType: AiActionType | undefined
): Promise<unknown> {
  const keys = [...ALWAYS, ...(actionType ? BY_ACTION[actionType] : ALL_MODULES)]
  return Promise.all(keys.map((key) => queryClient.invalidateQueries({ queryKey: [key] })))
}
