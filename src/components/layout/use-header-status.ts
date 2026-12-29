'use client'

import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { canAccessPermissions } from '@/components/layout/dashboard-nav'
import { useTriggerScanMutation, type ScanSummaryResult } from '@/features/approvals'
import { useTodaySummaryQuery } from '@/features/overview'
import { broadcastNotificationSync } from '@/lib/api-feedback'
import { toast } from '@/lib/toast'
import type { Permission } from '@/shared/permissions'
import { buildDashboardRoutes } from '@/shared/routes'

export type HeaderStatus = ReturnType<typeof useHeaderStatus>

export function useHeaderStatus(
  workspaceId: string | undefined,
  roleSlug: string | null,
  permissions: readonly Permission[]
) {
  const [scanResult, setScanResult] = useState<ScanSummaryResult | null>(null)
  const queryClient = useQueryClient()
  const runningStateRef = useRef<{ workspaceId: string | undefined; running: boolean }>({
    workspaceId,
    running: false
  })
  const hasWorkspace = Boolean(workspaceId)
  const can = (permission: Permission) =>
    hasWorkspace && canAccessPermissions(permissions, [permission])
  const today = useTodaySummaryQuery(hasWorkspace)
  const scanMutation = useTriggerScanMutation({
    onCompleted: (result) => setScanResult(result)
  })
  const routes = buildDashboardRoutes(roleSlug)

  const hasRunningScan = today.data?.hasRunningScan
  useEffect(() => {
    const prev = runningStateRef.current
    if (prev.workspaceId !== workspaceId) {
      runningStateRef.current = { workspaceId, running: Boolean(hasRunningScan) }
      return
    }
    if (prev.running && hasRunningScan === false) {
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: ['overview'] }),
        queryClient.invalidateQueries({ queryKey: ['approvals'] }),
        queryClient.invalidateQueries({ queryKey: ['notifications'] })
      ])
      broadcastNotificationSync()
      toast.success('Pemeriksaan toko selesai. Data sudah diperbarui.')
    }
    if (typeof hasRunningScan === 'boolean') {
      runningStateRef.current = { workspaceId, running: hasRunningScan }
    }
  }, [hasRunningScan, queryClient, workspaceId])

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
    transactionCount: today.data?.transactionCount ?? null,
    businessDate: today.data?.businessDate ?? null,
    lowStockCount: today.data?.lowStockCount ?? null,
    hasBeenScanned: today.data?.hasBeenScanned ?? null,
    hasOpenShift: today.data?.hasOpenShift ?? null,
    pendingApprovalsCount: today.data?.pendingApprovalCount ?? 0,
    scanPending: scanMutation.isPending || Boolean(today.data?.hasRunningScan),
    triggerScan: () => scanMutation.mutate(),
    scanResult,
    clearScanResult: () => setScanResult(null)
  }
}
