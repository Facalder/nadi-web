'use client'

import { useState } from 'react'
import { canAccessPermissions } from '@/components/layout/dashboard-nav'
import { useTriggerScanMutation, type ScanSummaryResult } from '@/features/approvals'
import { useTodaySummaryQuery } from '@/features/overview'
import type { Permission } from '@/shared/permissions'
import { buildDashboardRoutes } from '@/shared/routes'

export type HeaderStatus = ReturnType<typeof useHeaderStatus>

export function useHeaderStatus(
  workspaceId: string | undefined,
  roleSlug: string | null,
  permissions: readonly Permission[]
) {
  const [scanResult, setScanResult] = useState<ScanSummaryResult | null>(null)
  const hasWorkspace = Boolean(workspaceId)
  const can = (permission: Permission) =>
    hasWorkspace && canAccessPermissions(permissions, [permission])
  const today = useTodaySummaryQuery(hasWorkspace)
  const scanMutation = useTriggerScanMutation({
    onCompleted: (result) => setScanResult(result)
  })
  const routes = buildDashboardRoutes(roleSlug)

  return {
    hasWorkspace,
    workspaceId,
    canReadRevenue: can('forecast:read'),
    canReadShift: can('pos:shift'),
    canReadAi: can('ai:read'),
    canScanAi: can('ai:approve_draft'),
    revenueHref: can('pos:transact') ? routes.TRANSACTIONS : routes.DASHBOARD,
    todayFailed: today.isError,
    todayRetrying: today.isFetching,
    retryToday: () => void today.refetch(),
    revenueIdr: today.data?.revenueIdr ?? null,
    hasOpenShift: today.data?.hasOpenShift ?? null,
    pendingApprovalsCount: today.data?.pendingApprovalCount ?? 0,
    scanPending: scanMutation.isPending,
    triggerScan: () => scanMutation.mutate(),
    scanResult,
    clearScanResult: () => setScanResult(null)
  }
}
