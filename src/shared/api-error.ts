export type NormalizedApiError = {
  status: number
  code: string
  message: string
  requestId?: string
  isServerError: boolean
}

export class ApiClientError extends Error {
  readonly status: number
  readonly code: string
  readonly requestId?: string

  constructor(params: { status: number; code: string; message: string; requestId?: string }) {
    super(params.message)
    this.name = 'ApiClientError'
    this.status = params.status
    this.code = params.code
    this.requestId = params.requestId
  }
}

export function normalizeOperationalError(error: unknown): NormalizedApiError {
  if (error instanceof ApiClientError) {
    const isServerError = error.status >= 500
    return {
      status: error.status,
      code: error.code,
      message: isServerError
        ? 'Terjadi kendala pada server. Silakan coba beberapa saat lagi.'
        : error.message,
      requestId: isServerError ? error.requestId : undefined,
      isServerError
    }
  }

  return {
    status: 500,
    code: 'UNKNOWN_ERROR',
    message: 'Koneksi atau layanan sedang tidak dapat dijangkau. Coba ulangi sesaat lagi.',
    isServerError: true
  }
}
