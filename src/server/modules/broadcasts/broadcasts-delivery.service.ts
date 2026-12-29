import 'server-only'
import { createElement } from 'react'
import { requireDb } from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AppDatabase } from '@/server/db/client'
import { getServerEnv } from '@/server/env'
import { getLogger } from '@/server/logging/logger'
import { renderEmailMessage, resolveEmailBrandUrls } from '@/server/mail/ops-templates'
import type { EmailMessage } from '@/server/mail/resend'
import { RESEND_BATCH_LIMIT, sendEmailBatchWithResend } from '@/server/mail/resend-batch'
import { PlatformBroadcastEmail } from '@/server/mail/templates/platform-broadcast'
import type { BroadcastContentInput } from '@/shared/broadcast-schemas'
import { buildDashboardEntryHref, DASHBOARD_SUBPATHS, ROUTES } from '@/shared/routes'
import {
  acquireBroadcastLease,
  claimNextBatch,
  expireStaleDeliveries,
  findOpenBatch,
  findSendingBroadcastIds,
  finishBroadcastRun,
  loadBatchRecipients,
  resolveBatch
} from './broadcasts-delivery.repository'
import { findBroadcast } from './broadcasts.repository'
import type { BroadcastRow } from './broadcasts.types'

const HOUR_MS = 3_600_000
const LEASE_MS = 5 * 60_000
const MAX_BROADCAST_AGE_MS = 72 * HOUR_MS
const MAX_UNCONFIRMED_AGE_MS = 23 * HOUR_MS
const BATCH_SIZE_BY_ATTEMPT = [RESEND_BATCH_LIMIT, 10, 1] as const
const MAX_BATCHES_PER_TICK = 20
const MAX_BROADCASTS_PER_TICK = 3

export async function renderBroadcastEmail(
  content: BroadcastContentInput,
  to: string,
  bindings: RuntimeBindings
): Promise<EmailMessage> {
  const appUrl = getServerEnv(bindings).BETTER_AUTH_URL
  const brand = resolveEmailBrandUrls(appUrl)
  const origin = brand.appUrl ?? 'http://localhost:3000'
  return renderEmailMessage({
    to,
    subject: content.subject,
    element: createElement(PlatformBroadcastEmail, {
      heading: content.subject,
      message: content.message,
      actionUrl: new URL(ROUTES.DASHBOARD, origin).toString(),
      ...(content.kind === 'product_update'
        ? {
            preferencesUrl: new URL(
              buildDashboardEntryHref(
                `${DASHBOARD_SUBPATHS.SETTINGS}?konteks=akun&bagian=notifikasi`
              ),
              origin
            ).toString()
          }
        : {}),
      ...brand
    })
  })
}

async function sendNextBatch(
  db: AppDatabase,
  broadcast: BroadcastRow,
  template: EmailMessage,
  bindings: RuntimeBindings,
  now: Date
): Promise<{ done: boolean; errorCode: string | null }> {
  const batch =
    (await findOpenBatch(db, broadcast.id)) ??
    (await claimNextBatch(db, broadcast.id, BATCH_SIZE_BY_ATTEMPT, now))
  if (!batch) return { done: true, errorCode: null }

  const recipients = await loadBatchRecipients(db, broadcast.id, batch.batchKey, broadcast.kind)
  if (recipients.length === 0) return { done: false, errorCode: null }

  const outcome = await sendEmailBatchWithResend(
    recipients.map((recipient) => ({ ...template, to: recipient.email })),
    `broadcast/${batch.batchKey}`,
    bindings
  )
  if (outcome.status === 'accepted') {
    await resolveBatch(db, broadcast.id, batch.batchKey, 'sent', { now })
    return { done: false, errorCode: null }
  }
  if (outcome.status === 'unknown') return { done: true, errorCode: outcome.code }
  if (outcome.status === 'deferred') {
    await resolveBatch(db, broadcast.id, batch.batchKey, 'release', {
      errorCode: outcome.code,
      now
    })
    return { done: true, errorCode: outcome.code }
  }
  const canSplit = recipients.length > 1 && batch.attempts < BATCH_SIZE_BY_ATTEMPT.length - 1
  await resolveBatch(db, broadcast.id, batch.batchKey, canSplit ? 'retry_smaller' : 'failed', {
    errorCode: outcome.code,
    now
  })
  return { done: false, errorCode: null }
}

export async function deliverBroadcast(
  broadcastId: string,
  bindings: RuntimeBindings,
  options: { maxBatches: number; now?: Date }
): Promise<void> {
  const db = requireDb(bindings)
  const now = options.now ?? new Date()
  if (!(await acquireBroadcastLease(db, broadcastId, now, LEASE_MS))) return

  let lastErrorCode: string | null = null
  try {
    await expireStaleDeliveries(db, broadcastId, {
      broadcastBefore: new Date(now.getTime() - MAX_BROADCAST_AGE_MS),
      claimBefore: new Date(now.getTime() - MAX_UNCONFIRMED_AGE_MS)
    })
    const broadcast = await findBroadcast(db, broadcastId)
    if (!broadcast) return
    const template = await renderBroadcastEmail(
      { kind: broadcast.kind, subject: broadcast.subject, message: broadcast.message },
      '',
      bindings
    )
    for (let index = 0; index < options.maxBatches; index += 1) {
      const step = await sendNextBatch(db, broadcast, template, bindings, now)
      lastErrorCode = step.errorCode
      if (step.done) break
    }
  } finally {
    await finishBroadcastRun(db, broadcastId, lastErrorCode, now)
  }
}

export async function deliverBroadcastSafe(
  broadcastId: string,
  bindings: RuntimeBindings,
  options: { maxBatches: number; now?: Date }
): Promise<void> {
  try {
    await deliverBroadcast(broadcastId, bindings, options)
  } catch (error) {
    getLogger().warn({ err: error, broadcastId }, 'Pengiriman email massal tertunda')
  }
}

export async function deliverDueBroadcastsSafe(
  bindings: RuntimeBindings,
  now = new Date()
): Promise<void> {
  if (!bindings.DB) return
  try {
    const ids = await findSendingBroadcastIds(requireDb(bindings), MAX_BROADCASTS_PER_TICK)
    for (const id of ids) {
      await deliverBroadcastSafe(id, bindings, { maxBatches: MAX_BATCHES_PER_TICK, now })
    }
  } catch (error) {
    getLogger().warn({ err: error }, 'Gagal memeriksa antrean email massal')
  }
}
