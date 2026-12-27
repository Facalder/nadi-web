import 'server-only'
import { HTTPException } from 'hono/http-exception'
import { ZodError } from 'zod'
import type { ContentfulStatusCode } from 'hono/utils/http-status'

export type ValidationIssue = {
  path: string
  message: string
}

export class AppError extends Error {
  readonly statusCode: ContentfulStatusCode
  readonly code: string
  readonly isOperational: boolean
  readonly issues?: ValidationIssue[]

  constructor(options: {
    message: string
    statusCode: ContentfulStatusCode
    code: string
    isOperational?: boolean
    issues?: ValidationIssue[]
  }) {
    super(options.message)
    this.name = this.constructor.name
    this.statusCode = options.statusCode
    this.code = options.code
    this.isOperational = options.isOperational ?? true
    this.issues = options.issues
  }
}

export class BadRequestError extends AppError {
  constructor(message = 'Permintaan tidak valid', code = 'BAD_REQUEST') {
    super({ message, statusCode: 400, code })
  }
}

export class ValidationError extends AppError {
  constructor(message = 'Validasi input gagal', issues?: ValidationIssue[]) {
    super({ message, statusCode: 422, code: 'VALIDATION_ERROR', issues })
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Autentikasi diperlukan', code = 'UNAUTHORIZED') {
    super({ message, statusCode: 401, code })
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Akses ditolak', code = 'FORBIDDEN') {
    super({ message, statusCode: 403, code })
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Resource tidak ditemukan', code = 'NOT_FOUND') {
    super({ message, statusCode: 404, code })
  }
}

export class ConflictError extends AppError {
  constructor(message = 'Data sudah ada atau terjadi konflik', code = 'CONFLICT') {
    super({ message, statusCode: 409, code })
  }
}

export class RateLimitError extends AppError {
  constructor(message = 'Terlalu banyak permintaan, coba beberapa saat lagi') {
    super({ message, statusCode: 429, code: 'RATE_LIMIT_EXCEEDED' })
  }
}

export class TimeoutError extends AppError {
  constructor(message = 'Waktu proses permintaan habis') {
    super({ message, statusCode: 504, code: 'REQUEST_TIMEOUT' })
  }
}

export class ServiceUnavailableError extends AppError {
  constructor(message = 'Layanan sementara tidak tersedia') {
    super({ message, statusCode: 503, code: 'SERVICE_UNAVAILABLE' })
  }
}

function collectErrorText(error: unknown): string {
  if (!(error instanceof Error)) {
    return String(error ?? '')
  }
  const causeText = error.cause ? collectErrorText(error.cause) : ''
  const aggregateText =
    error instanceof AggregateError ? error.errors.map(collectErrorText).join(' ') : ''
  return `${error.message} ${causeText} ${aggregateText}`.trim()
}

function mapSqliteError(text: string): AppError | null {
  if (text.includes('SQLITE_CONSTRAINT_UNIQUE') || text.includes('UNIQUE constraint failed')) {
    return new ConflictError('Data duplikat melanggar batasan unik')
  }
  if (
    text.includes('SQLITE_CONSTRAINT_FOREIGNKEY') ||
    text.includes('FOREIGN KEY constraint failed')
  ) {
    return new BadRequestError(
      'Data terkait tidak ditemukan atau masih digunakan',
      'FOREIGN_KEY_VIOLATION'
    )
  }
  if (
    text.includes('SQLITE_CONSTRAINT_CHECK') ||
    text.includes('SQLITE_CONSTRAINT_NOTNULL') ||
    text.includes('NOT NULL constraint failed') ||
    text.includes('CHECK constraint failed')
  ) {
    return new BadRequestError(
      'Isian data belum sesuai aturan yang berlaku',
      'CONSTRAINT_VIOLATION'
    )
  }
  if (/no such (column|table)|syntax error/.test(text)) {
    return null
  }
  if (text.includes('SQLITE_BUSY') || text.includes('D1_ERROR')) {
    return new ServiceUnavailableError('Database sedang sibuk, silakan ulangi sesaat lagi')
  }
  return null
}

export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) {
    return error
  }
  if (error instanceof ZodError) {
    return new ValidationError(
      'Validasi input gagal',
      error.issues.map((issue) => ({
        path: issue.path.join('.') || 'root',
        message: issue.message
      }))
    )
  }
  if (error instanceof HTTPException) {
    const isServerError = error.status >= 500
    return new AppError({
      message: isServerError
        ? 'Terjadi kesalahan internal pada server'
        : error.message || 'Kesalahan permintaan HTTP',
      statusCode: error.status,
      code: `HTTP_${error.status}`,
      isOperational: !isServerError
    })
  }
  const sqliteMapped = mapSqliteError(collectErrorText(error))
  if (sqliteMapped) {
    return sqliteMapped
  }
  return new AppError({
    message: 'Terjadi kesalahan internal pada server',
    statusCode: 500,
    code: 'INTERNAL_SERVER_ERROR',
    isOperational: false
  })
}
