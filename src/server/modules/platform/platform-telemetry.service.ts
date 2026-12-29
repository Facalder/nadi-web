import 'server-only'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import { createDbClient } from '@/server/db/client'
import { getServerEnv } from '@/server/env'
import { getLogger } from '@/server/logging/logger'
import { purgeExpiredRateLimitBuckets } from '@/server/rate-limit/d1-store'
import type { ClientErrorReportInput } from '@/shared/platform-schemas'
import {
  insertCronRun,
  insertSystemErrorEvent,
  purgeOldTelemetryRows
} from './platform-telemetry.repository'
import type { RecordCronRunInput, RecordSystemErrorInput } from './platform.types'

const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi
const LONG_TOKEN_RE = /\/[A-Za-z0-9_-]{20,}(?=\/|$)/g
const NUMERIC_SEGMENT_RE = /\/\d+(?=\/|$)/g

export function normalizeRoutePattern(rawPath: string): string {
  const withoutQuery = rawPath.split('?')[0]?.trim() || '/'
  const prefixed = withoutQuery.startsWith('/') ? withoutQuery : `/${withoutQuery}`
  return prefixed
    .replace(UUID_RE, ':id')
    .replace(NUMERIC_SEGMENT_RE, '/:id')
    .replace(LONG_TOKEN_RE, '/:token')
    .slice(0, 120)
}

export async function recordCronRunSafe(
  bindings: RuntimeBindings,
  input: RecordCronRunInput
): Promise<void> {
  if (!bindings.DB) return
  try {
    await insertCronRun(createDbClient(bindings.DB), input)
  } catch (error) {
    getLogger().warn({ err: error }, 'Gagal mencatat riwayat cron ke D1')
  }
}

export async function recordSystemErrorSafe(
  bindings: RuntimeBindings,
  input: RecordSystemErrorInput
): Promise<void> {
  if (!bindings.DB) return
  try {
    await insertSystemErrorEvent(createDbClient(bindings.DB), {
      ...input,
      routePattern: normalizeRoutePattern(input.routePattern)
    })
  } catch (error) {
    getLogger().warn({ err: error }, 'Gagal mencatat kejadian error ke D1')
  }
}

export async function reportClientError(
  input: ClientErrorReportInput,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<{ accepted: true }> {
  await recordSystemErrorSafe(bindings, {
    source: 'client_ui',
    code: input.code,
    statusCode: 0,
    routePattern: input.routePattern,
    method: 'CLIENT',
    requestId: input.digest ?? requestId ?? null,
    occurrenceCount: input.count ?? 1,
    occurredAt: new Date()
  })
  return { accepted: true }
}

export async function purgeTelemetryRetentionSafe(
  bindings: RuntimeBindings,
  now = new Date()
): Promise<void> {
  if (!bindings.DB) return
  const retentionDays = getServerEnv(bindings).TELEMETRY_RETENTION_DAYS
  const cutoff = new Date(now.getTime() - retentionDays * 86_400_000)
  try {
    await Promise.all([
      purgeOldTelemetryRows(createDbClient(bindings.DB), cutoff),
      purgeExpiredRateLimitBuckets(bindings.DB, now.getTime())
    ])
  } catch (error) {
    getLogger().warn({ err: error }, 'Gagal membersihkan telemetri dan bucket rate limit lama')
  }
}
