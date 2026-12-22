export type ApiMeta = {
  requestId: string
  timestamp: string
}

export type ApiSuccessResponse<T> = {
  success: true
  data: T
  meta: ApiMeta
}

export type ApiErrorDetail = {
  code: string
  message: string
  issues?: Array<{ path: string; message: string }>
}

export type ApiErrorResponse = {
  success: false
  error: ApiErrorDetail
  meta: ApiMeta
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse

export type CursorPage<T> = {
  items: T[]
  nextCursor: string | null
  hasMore: boolean
}

export type OffsetPage<T> = {
  items: T[]
  total: number
  page: number
  limit: number
}
