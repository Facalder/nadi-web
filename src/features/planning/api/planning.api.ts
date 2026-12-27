import { apiClient, unwrapApiResponse } from '@/lib/axios'
import type { ApiResponse, CursorPage } from '@/shared/api-contract'
import { cleanParams } from '@/shared/format'
import type { ImportType } from '@/shared/enums'
import { API_ROUTES } from '@/shared/routes'
import type { CalendarEventItem, CalendarEventPayload, ImportItem, PurchasePlan } from '../types'

const FORECAST_BASE = API_ROUTES.FORECAST
const IMPORT_BASE = API_ROUTES.IMPORTS

export async function fetchPurchasePlan(signal?: AbortSignal): Promise<PurchasePlan> {
  const response = await apiClient.get<ApiResponse<PurchasePlan>>(`${FORECAST_BASE}/plan`, {
    signal
  })
  return unwrapApiResponse(response)
}

export async function fetchCalendarEvents(
  params: { cursor?: string; limit?: number; fromDate?: string; toDate?: string },
  signal?: AbortSignal
): Promise<CursorPage<CalendarEventItem>> {
  const response = await apiClient.get<ApiResponse<CursorPage<CalendarEventItem>>>(
    `${FORECAST_BASE}/calendar`,
    { params: cleanParams(params), signal }
  )
  return unwrapApiResponse(response)
}

export async function fetchCalendarRange(
  range: { fromDate: string; toDate: string },
  signal?: AbortSignal
): Promise<CalendarEventItem[]> {
  const items: CalendarEventItem[] = []
  let cursor: string | undefined
  do {
    const page = await fetchCalendarEvents({ ...range, cursor, limit: 100 }, signal)
    items.push(...page.items)
    cursor = page.nextCursor ?? undefined
  } while (cursor)
  return items
}

export async function saveCalendarEvent(
  id: string | undefined,
  payload: CalendarEventPayload
): Promise<CalendarEventItem> {
  const response = id
    ? await apiClient.patch<ApiResponse<CalendarEventItem>>(
        `${FORECAST_BASE}/calendar/${id}`,
        payload
      )
    : await apiClient.post<ApiResponse<CalendarEventItem>>(`${FORECAST_BASE}/calendar`, payload)
  return unwrapApiResponse(response)
}

export async function deleteCalendarEvent(eventId: string): Promise<void> {
  await apiClient.delete(`${FORECAST_BASE}/calendar/${eventId}`)
}

export async function fetchImports(
  params: { cursor?: string; limit?: number },
  signal?: AbortSignal
): Promise<CursorPage<ImportItem>> {
  const response = await apiClient.get<ApiResponse<CursorPage<ImportItem>>>(IMPORT_BASE, {
    params: cleanParams(params),
    signal
  })
  return unwrapApiResponse(response)
}

export async function uploadImportFile(file: File, importType: ImportType): Promise<ImportItem> {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('importType', importType)
  const response = await apiClient.post<ApiResponse<ImportItem>>(
    `${IMPORT_BASE}/upload`,
    formData,
    {
      headers: { 'Content-Type': 'multipart/form-data' }
    }
  )
  return unwrapApiResponse(response)
}

export async function commitImport(importId: string): Promise<ImportItem> {
  const response = await apiClient.post<ApiResponse<ImportItem>>(
    `${IMPORT_BASE}/${importId}/commit`,
    {}
  )
  return unwrapApiResponse(response)
}

export async function fetchImportDetail(
  importId: string,
  signal?: AbortSignal
): Promise<ImportItem> {
  const response = await apiClient.get<ApiResponse<ImportItem>>(`${IMPORT_BASE}/${importId}`, {
    signal
  })
  return unwrapApiResponse(response)
}

export async function deleteImport(importId: string): Promise<void> {
  await apiClient.delete(`${IMPORT_BASE}/${importId}`)
}
