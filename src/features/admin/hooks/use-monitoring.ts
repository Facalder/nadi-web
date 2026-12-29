'use client'

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { adminAlertPulseQueryKey } from '@/lib/admin-alert-pulse'
import { SUPPRESS_GLOBAL_ERROR_TOAST } from '@/lib/api-feedback'
import { toast } from '@/lib/toast'
import {
  acknowledgeIncident,
  fetchIncidents,
  fetchMonitoringOverview,
  fetchMonitoringSystem,
  fetchMonitoringTrends,
  markIncidentsSeen,
  runMonitoringCheck
} from '../api/monitoring.api'
import type { ListIncidentsQuery, TrendDays, WatchOutcome } from '../types'
import { adminQueryKeys } from './use-admin'
import { playAdminAlertSound } from './admin-alert-sound'

export const monitoringQueryKeys = {
  all: [...adminQueryKeys.all, 'monitoring'] as const,
  overview: () => [...monitoringQueryKeys.all, 'overview'] as const,
  trends: (days: TrendDays) => [...monitoringQueryKeys.all, 'trends', days] as const,
  system: () => [...monitoringQueryKeys.all, 'system'] as const,
  incidents: (params: Partial<ListIncidentsQuery>) =>
    [...monitoringQueryKeys.all, 'incidents', params] as const
}

type MonitoringQueryOptions = {
  enabled?: boolean
  suppressGlobalErrorToast?: boolean
}

export function useMonitoringOverviewQuery(options?: MonitoringQueryOptions) {
  return useQuery({
    queryKey: monitoringQueryKeys.overview(),
    queryFn: ({ signal }) => fetchMonitoringOverview(signal),
    enabled: options?.enabled ?? true,
    meta: options?.suppressGlobalErrorToast ? SUPPRESS_GLOBAL_ERROR_TOAST : undefined
  })
}

export function useMonitoringTrendsQuery(days: TrendDays, options?: MonitoringQueryOptions) {
  return useQuery({
    queryKey: monitoringQueryKeys.trends(days),
    queryFn: ({ signal }) => fetchMonitoringTrends(days, signal),
    placeholderData: keepPreviousData,
    enabled: options?.enabled ?? true,
    meta: options?.suppressGlobalErrorToast ? SUPPRESS_GLOBAL_ERROR_TOAST : undefined
  })
}

export function useMonitoringSystemQuery(options?: MonitoringQueryOptions) {
  return useQuery({
    queryKey: monitoringQueryKeys.system(),
    queryFn: ({ signal }) => fetchMonitoringSystem(signal),
    enabled: options?.enabled ?? true,
    meta: options?.suppressGlobalErrorToast ? SUPPRESS_GLOBAL_ERROR_TOAST : undefined
  })
}

export function useIncidentsQuery(params: Partial<ListIncidentsQuery>, enabled = true) {
  return useQuery({
    queryKey: monitoringQueryKeys.incidents(params),
    queryFn: ({ signal }) => fetchIncidents(params, signal),
    placeholderData: keepPreviousData,
    enabled
  })
}

function describeOutcome(outcome: WatchOutcome): string {
  if (outcome.opened > 0) return `${outcome.opened} masalah baru ditemukan.`
  if (outcome.resolved > 0) return `${outcome.resolved} masalah sudah pulih.`
  return outcome.active > 0
    ? `Tidak ada masalah baru. ${outcome.active} masih aktif.`
    : 'Tidak ada masalah. Toko dan layanan berjalan normal.'
}

export function useRunMonitoringMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: runMonitoringCheck,
    onSuccess: (outcome) => {
      toast.success('Pemeriksaan selesai.', { description: describeOutcome(outcome) })
      void queryClient.invalidateQueries({ queryKey: monitoringQueryKeys.all })
    },
    onError: () => {
      void playAdminAlertSound('failure')
    }
  })
}

export function useMarkIncidentsSeenMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: markIncidentsSeen,
    meta: SUPPRESS_GLOBAL_ERROR_TOAST,
    onSuccess: (pulse) => {
      queryClient.setQueryData(adminAlertPulseQueryKey, pulse)
    }
  })
}

export function useAcknowledgeIncidentMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (vars: { incidentId: string; note: string }) =>
      acknowledgeIncident(vars.incidentId, vars.note),
    onSuccess: (result) => {
      toast.success(
        result.status === 'resolved'
          ? 'Masalah ini sudah pulih lebih dulu.'
          : 'Masalah ditandai sedang ditangani.'
      )
      void queryClient.invalidateQueries({ queryKey: monitoringQueryKeys.all })
    }
  })
}
