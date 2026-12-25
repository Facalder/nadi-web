'use client'

import { canAccessPermissions } from '@/components/layout/dashboard-nav'
import { useTriggerScanMutation } from '@/features/approvals'
import { useTodaySummaryQuery } from '@/features/overview'
import type { Permission } from '@/shared/permissions'
import { ROUTES } from '@/shared/routes'

export type HeaderStatus = ReturnType<typeof useHeaderStatus>

export function useHeaderStatus(
  workspaceId: string | undefined,
  permissions: readonly Permission[]
) {
  const hasWorkspace = Boolean(workspaceId)
  const can = (permission: Permission) =>
    hasWorkspace && canAccessPermissions(permissions, [permission])
  const today = useTodaySummaryQuery(hasWorkspace)
  const scanMutation = useTriggerScanMutation()

  return {
    hasWorkspace,
    canReadRevenue: can('forecast:read'),
    canReadShift: can('pos:shift'),
    canReadAi: can('ai:read'),
    canScanAi: can('ai:approve_draft'),
    revenueHref: can('pos:transact') ? ROUTES.TRANSACTIONS : ROUTES.DASHBOARD,
    todayFailed: today.isError,
    todayRetrying: today.isFetching,
    retryToday: () => void today.refetch(),
    revenueIdr: today.data?.revenueIdr ?? null,
    hasOpenShift: today.data?.hasOpenShift ?? null,
    pendingApprovalsCount: today.data?.pendingApprovalCount ?? 0,
    scanPending: scanMutation.isPending,
    triggerScan: () => scanMutation.mutate()
  }
}
