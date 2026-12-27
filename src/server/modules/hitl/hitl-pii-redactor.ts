import 'server-only'
import { APP_CONSTANTS } from '@/shared/constants'
import type { AiAgentTriggerType, AiProposalStatus } from '@/shared/enums'
import type { WorkspaceAccessContext } from '@/server/modules/auth/auth.types'

const EMAIL_PATTERN = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g
const PHONE_PATTERN = /(?:\+62|62|08)[0-9][0-9 -]{6,14}[0-9]/g
const ADDRESS_PATTERN =
  /\b(?:[Jj][Ll][Nn]?\.\s+[A-Za-z0-9 .#/-]{3,40}|[Jj]alan\s+[A-Z][A-Za-z0-9 .#/-]{2,35}(?:\s+[Nn]o\.?\s*\d+[A-Za-z]?|\s+\d+))/g

const AUTOMATIC_TRIGGERS = new Set<AiAgentTriggerType>([
  'proactive_scan',
  'scheduled_daily',
  'scheduled_weekly',
  'scheduled_monthly',
  'scheduled_yearly'
])

export type MaskedScanProduct = {
  id: string
  name: string
  category: string
  unitsSold7d: number
  sellPriceIdr: number
  costPriceIdr: number
  stockQty: number
  hasRecipe: boolean
  minStockThreshold: number
  catalogVersion: number
}

export type MaskedScanCustomer = {
  maskCode: string
  segmentTag: string
  totalOrdersCount: number
  totalSpentIdr: number
}

export type MaskedScanContext = {
  workspaceName: string
  businessType: string
  businessTypeLabel: string | null
  timezone: string
  dataSummary: {
    finishedGoodCount: number
    rawMaterialCount: number
    recipeCount: number
    supplierCount: number
    categoryCount: number
    salesDaysCount: number
  }
  products: MaskedScanProduct[]
  revenue7dIdr: number
  shiftVariances: Array<{ varianceIdr: number; openedAt: string }>
  maskedCustomers: MaskedScanCustomer[]
  expenseSummaryIdr: number
  ownerPreferences?: {
    totalDecided: number
    approvedCount: number
    rejectedCount: number
    topRejectionReasons: string[]
    adjustedProductCount: number
  }
}

export function redactFreeTextPii(text: string): string {
  return text
    .replace(EMAIL_PATTERN, '[EMAIL_MASKED]')
    .replace(PHONE_PATTERN, '[NO_HP_MASKED]')
    .replace(ADDRESS_PATTERN, '[ALAMAT_MASKED]')
}

export function computeAutoSnoozeState(options: {
  triggerType: AiAgentTriggerType
  recentProposalStatuses: AiProposalStatus[]
  lastActivityAt: Date | null
  now: Date
}): boolean {
  if (!AUTOMATIC_TRIGGERS.has(options.triggerType)) {
    return false
  }
  const streak = APP_CONSTANTS.AUTO_SNOOZE_EXPIRED_STREAK
  if (options.recentProposalStatuses.length < streak) {
    return false
  }
  const topStreak = options.recentProposalStatuses.slice(0, streak)
  const allExpired = topStreak.every((status) => status === 'expired')
  if (!allExpired) {
    return false
  }
  if (!options.lastActivityAt) {
    return true
  }
  const elapsedMs = options.now.getTime() - options.lastActivityAt.getTime()
  const thresholdMs = APP_CONSTANTS.AUTO_SNOOZE_LOOKBACK_DAYS * 86_400_000
  return elapsedMs >= thresholdMs
}

export function resolveActorApprovalLimits(
  workspace: WorkspaceAccessContext,
  policy: {
    maxPoAmountIdr: number
    maxDiscountPercent: number
    managerMaxPoAmountIdr: number
    managerMaxDiscountPercent: number
  }
): { maxPoAmountIdr: number; maxDiscountPercent: number } {
  if (workspace.systemKey === 'owner') {
    return {
      maxPoAmountIdr: policy.maxPoAmountIdr,
      maxDiscountPercent: policy.maxDiscountPercent
    }
  }
  return {
    maxPoAmountIdr: Math.min(
      workspace.maxPoAmountIdr ?? policy.managerMaxPoAmountIdr,
      policy.maxPoAmountIdr
    ),
    maxDiscountPercent: Math.min(
      workspace.maxDiscountPercent ?? policy.managerMaxDiscountPercent,
      policy.maxDiscountPercent
    )
  }
}

export function buildMaskedScanContextJson(context: MaskedScanContext): string {
  return redactFreeTextPii(JSON.stringify(context))
}

export async function computeContextDigest(serialized: string): Promise<string> {
  const bytes = new TextEncoder().encode(serialized)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}
