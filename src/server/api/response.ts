import 'server-only'
import type { Context } from 'hono'
import type { ContentfulStatusCode } from 'hono/utils/http-status'
import type { ApiErrorResponse, ApiMeta, ApiSuccessResponse } from '@/shared/api-contract'
import type { ValidationIssue } from './errors'
import type { AppEnv } from './types'

function createMeta(c: Context<AppEnv>): ApiMeta {
  return {
    requestId: c.get('requestId') ?? 'unknown',
    timestamp: new Date().toISOString()
  }
}

export function jsonOk<T>(c: Context<AppEnv>, data: T, status: ContentfulStatusCode = 200) {
  const payload: ApiSuccessResponse<T> = {
    success: true,
    data,
    meta: createMeta(c)
  }
  return c.json(payload, status)
}

export function jsonCreated<T>(c: Context<AppEnv>, data: T) {
  return jsonOk(c, data, 201)
}

export function jsonFail(
  c: Context<AppEnv>,
  options: {
    status: ContentfulStatusCode
    code: string
    message: string
    issues?: ValidationIssue[]
  }
) {
  const payload: ApiErrorResponse = {
    success: false,
    error: {
      code: options.code,
      message: options.message,
      ...(options.issues ? { issues: options.issues } : {})
    },
    meta: createMeta(c)
  }
  return c.json(payload, options.status)
}
