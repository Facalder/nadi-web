'use client'

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { getMonthGridRange } from '@/shared/calendar-dates'
import type { ImportType } from '@/shared/enums'
import {
  commitImport,
  deleteCalendarEvent,
  deleteImport,
  fetchCalendarEvents,
  fetchCalendarRange,
  fetchForecasts,
  fetchImportDetail,
  fetchImports,
  generateForecasts,
  saveCalendarEvent,
  seedIndonesiaCalendar,
  uploadImportFile
} from '../api/planning.api'
import type { CalendarEventPayload } from '../types'

export const planningQueryKeys = {
  all: ['planning'] as const,
  forecasts: (cursor?: string) => [...planningQueryKeys.all, 'forecasts', cursor] as const,
  calendar: (cursor?: string) => [...planningQueryKeys.all, 'calendar', cursor] as const,
  calendarMonth: (monthKey: string) =>
    [...planningQueryKeys.all, 'calendar-month', monthKey] as const,
  imports: (cursor?: string) => [...planningQueryKeys.all, 'imports', cursor] as const,
  importDetail: (id: string) => [...planningQueryKeys.all, 'import-detail', id] as const
}

const SUPPRESS_TOAST = { suppressGlobalErrorToast: true } as const

export function useForecastsQuery(cursor?: string) {
  return useQuery({
    queryKey: planningQueryKeys.forecasts(cursor),
    queryFn: ({ signal }) => fetchForecasts({ cursor, limit: 30 }, signal),
    placeholderData: keepPreviousData,
    meta: SUPPRESS_TOAST
  })
}

export function useCalendarQuery(cursor?: string) {
  return useQuery({
    queryKey: planningQueryKeys.calendar(cursor),
    queryFn: ({ signal }) => fetchCalendarEvents({ cursor, limit: 30 }, signal),
    placeholderData: keepPreviousData,
    meta: SUPPRESS_TOAST
  })
}

export function useCalendarMonthQuery(monthKey: string) {
  return useQuery({
    queryKey: planningQueryKeys.calendarMonth(monthKey),
    queryFn: ({ signal }) => fetchCalendarRange(getMonthGridRange(monthKey), signal),
    meta: SUPPRESS_TOAST
  })
}

export function useImportsQuery(cursor?: string) {
  return useQuery({
    queryKey: planningQueryKeys.imports(cursor),
    queryFn: ({ signal }) => fetchImports({ cursor, limit: 20 }, signal),
    placeholderData: keepPreviousData,
    meta: SUPPRESS_TOAST
  })
}

export function useImportDetailQuery(importId: string | null) {
  return useQuery({
    queryKey: planningQueryKeys.importDetail(importId ?? ''),
    queryFn: ({ signal }) => fetchImportDetail(importId ?? '', signal),
    enabled: Boolean(importId),
    meta: SUPPRESS_TOAST
  })
}

export function usePlanningMutations() {
  const queryClient = useQueryClient()
  return {
    generate: useMutation({
      mutationFn: generateForecasts,
      onSuccess: async (res) => {
        toast.success(`Perkiraan diperbarui (${res.generatedCount} baris).`)
        await queryClient.invalidateQueries({ queryKey: planningQueryKeys.all })
      }
    }),
    seedCalendar: useMutation({
      mutationFn: seedIndonesiaCalendar,
      onSuccess: async () => {
        toast.success('Hari libur dan gajian Indonesia berhasil ditambahkan.')
        await queryClient.invalidateQueries({ queryKey: planningQueryKeys.all })
      }
    }),
    saveEvent: useMutation({
      mutationFn: (vars: { id?: string; payload: CalendarEventPayload }) =>
        saveCalendarEvent(vars.id, vars.payload),
      onSuccess: async (_d, vars) => {
        toast.success(vars.id ? 'Agenda diperbarui.' : 'Agenda ditambahkan.')
        await queryClient.invalidateQueries({ queryKey: planningQueryKeys.all })
      }
    }),
    removeEvent: useMutation({
      mutationFn: deleteCalendarEvent,
      onSuccess: async () => {
        toast.success('Agenda dipindahkan ke Tempat Sampah.')
        await queryClient.invalidateQueries({ queryKey: planningQueryKeys.all })
      }
    }),
    uploadImport: useMutation({
      mutationFn: (vars: { file: File; importType: ImportType }) =>
        uploadImportFile(vars.file, vars.importType),
      onSuccess: async () => {
        toast.success('Berkas diunggah dan selesai diperiksa.')
        await queryClient.invalidateQueries({ queryKey: planningQueryKeys.imports() })
      }
    }),
    commitImport: useMutation({
      mutationFn: commitImport,
      onSuccess: async () => {
        toast.success('Data impor berhasil disimpan ke toko.')
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: planningQueryKeys.all }),
          queryClient.invalidateQueries({ queryKey: ['overview'] }),
          queryClient.invalidateQueries({ queryKey: ['catalog'] })
        ])
      }
    }),
    removeImport: useMutation({
      mutationFn: deleteImport,
      onSuccess: async () => {
        toast.success('Berkas impor dipindahkan ke Tempat Sampah.')
        await queryClient.invalidateQueries({ queryKey: planningQueryKeys.all })
      }
    })
  }
}
