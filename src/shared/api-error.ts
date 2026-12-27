export type ClientValidationIssue = {
  path: string
  message: string
}

export type NormalizedApiError = {
  status: number
  code: string
  message: string
  description?: string
  requestId?: string
  issues?: ClientValidationIssue[]
  isServerError: boolean
}

export class ApiClientError extends Error {
  readonly status: number
  readonly code: string
  readonly requestId?: string
  readonly issues?: ClientValidationIssue[]

  constructor(params: {
    status: number
    code: string
    message: string
    requestId?: string
    issues?: ClientValidationIssue[]
  }) {
    super(params.message)
    this.name = 'ApiClientError'
    this.status = params.status
    this.code = params.code
    this.requestId = params.requestId
    this.issues = params.issues
  }
}

export function isRefundConfirmationError(error: unknown): boolean {
  return error instanceof ApiClientError && error.code === 'REFUND_CONFIRMATION_REQUIRED'
}

const TECHNICAL_ERROR_PATTERN =
  /SQLITE_|D1_ERROR|ECONN|ETIMEDOUT|ENOTFOUND|ERR_[A-Z0-9_]+|HTTP\s*\d{3}|TypeError|SyntaxError|ReferenceError|RangeError|Cannot read|Unexpected token|FetchError|NetworkError|AxiosError|Request failed with status code|^[A-Z0-9_]{4,}$/

function pickSafeMessage(raw: string | undefined, fallback: string): string {
  const trimmed = raw?.trim()
  if (!trimmed || TECHNICAL_ERROR_PATTERN.test(trimmed)) return fallback
  return trimmed
}

function resolveFriendlyError(
  status: number,
  code: string,
  rawMessage: string | undefined,
  issues?: ClientValidationIssue[]
): { message: string; description: string } {
  if (code === 'NETWORK_ERROR' || status === 0) {
    return {
      message: 'Tidak bisa terhubung.',
      description: 'Periksa koneksi internetmu lalu coba lagi.'
    }
  }
  if (code === 'REQUEST_TIMEOUT' || status === 408 || status === 504) {
    return {
      message: 'Permintaan memakan waktu terlalu lama.',
      description: 'Koneksi sedang lambat atau layanan sibuk. Coba ulangi sebentar lagi.'
    }
  }
  if (status >= 500) {
    return {
      message: 'Layanan sedang mengalami kendala sementara.',
      description: 'Tenang, datamu tetap aman. Coba lagi beberapa saat lagi.'
    }
  }
  if (status === 401) {
    return {
      message: pickSafeMessage(rawMessage, 'Sesi masukmu sudah berakhir.'),
      description: 'Masuk kembali untuk melanjutkan pekerjaanmu.'
    }
  }
  if (status === 403) {
    return {
      message: pickSafeMessage(rawMessage, 'Kamu tidak punya izin untuk tindakan ini.'),
      description: 'Hubungi pemilik toko jika kamu memerlukan akses tambahan.'
    }
  }
  if (status === 404) {
    return {
      message: pickSafeMessage(rawMessage, 'Data yang diminta tidak ditemukan.'),
      description: 'Data mungkin sudah dihapus atau dipindahkan.'
    }
  }
  if (status === 409) {
    return {
      message: pickSafeMessage(rawMessage, 'Data sudah digunakan atau bentrok dengan data lain.'),
      description: 'Periksa kembali isianmu lalu simpan ulang.'
    }
  }
  if (status === 413) {
    return {
      message: 'Ukuran berkas atau data terlalu besar.',
      description: 'Perkecil ukuran berkas lalu coba unggah kembali.'
    }
  }
  if (status === 429) {
    return {
      message: 'Terlalu banyak permintaan dalam waktu singkat.',
      description: 'Tunggu beberapa saat sebelum mencoba lagi.'
    }
  }
  if (status === 400 || status === 422) {
    const firstIssue = issues?.[0]?.message
    return {
      message: pickSafeMessage(rawMessage, 'Beberapa isian belum sesuai.'),
      description:
        firstIssue && !TECHNICAL_ERROR_PATTERN.test(firstIssue)
          ? firstIssue
          : 'Periksa kembali isian yang ditandai lalu coba lagi.'
    }
  }
  return {
    message: pickSafeMessage(rawMessage, 'Permintaan belum dapat diproses.'),
    description: 'Silakan coba kembali beberapa saat lagi.'
  }
}

export function normalizeOperationalError(error: unknown): NormalizedApiError {
  if (error instanceof ApiClientError) {
    const isServerError = error.status >= 500
    const safeIssues = isServerError ? undefined : error.issues
    const friendly = resolveFriendlyError(error.status, error.code, error.message, safeIssues)
    return {
      status: error.status,
      code: error.code,
      message: friendly.message,
      description: friendly.description,
      requestId: isServerError ? error.requestId : undefined,
      issues: safeIssues,
      isServerError
    }
  }

  return {
    status: 500,
    code: 'UNKNOWN_ERROR',
    message: 'Koneksi atau layanan sedang tidak dapat dijangkau.',
    description: 'Periksa koneksi internetmu lalu coba ulangi sebentar lagi.',
    isServerError: true
  }
}
