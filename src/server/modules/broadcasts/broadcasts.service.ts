import 'server-only'
import { BadRequestError, ConflictError, NotFoundError } from '@/server/api/errors'
import { requireDb } from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AppDatabase } from '@/server/db/client'
import { sendEmailWithResend } from '@/server/mail/resend'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import { verifyAdminReauthPassword } from '@/server/modules/platform/platform.service'
import type {
  BroadcastContentInput,
  BroadcastDeliveryStatus,
  BroadcastDto,
  BroadcastOverviewDto,
  CreateBroadcastInput
} from '@/shared/broadcast-schemas'
import { deliverBroadcastSafe, renderBroadcastEmail } from './broadcasts-delivery.service'
import {
  cancelBroadcast,
  countDeliveriesByStatus,
  countEligibleOwners,
  createBroadcastWithDeliveries,
  findBroadcast,
  listRecentBroadcasts
} from './broadcasts.repository'
import type { BroadcastRow } from './broadcasts.types'

const RECENT_LIMIT = 20

async function toBroadcastDtos(
  db: AppDatabase,
  rows: readonly BroadcastRow[]
): Promise<BroadcastDto[]> {
  const counts = await countDeliveriesByStatus(
    db,
    rows.map((row) => row.id)
  )
  return rows.map((row) => {
    const own = counts.filter((item) => item.broadcastId === row.id)
    const sum = (...statuses: BroadcastDeliveryStatus[]) =>
      own.reduce((total, item) => (statuses.includes(item.status) ? total + item.total : total), 0)
    return {
      id: row.id,
      kind: row.kind,
      subject: row.subject,
      message: row.message,
      status: row.status,
      recipientCount: own.reduce((total, item) => total + item.total, 0),
      sentCount: sum('sent'),
      failedCount: sum('failed'),
      skippedCount: sum('skipped', 'cancelled'),
      waitingCount: sum('pending', 'sending'),
      lastErrorCode: row.lastErrorCode,
      createdAt: row.createdAt.toISOString(),
      completedAt: row.completedAt?.toISOString() ?? null
    }
  })
}

async function requireBroadcastDto(db: AppDatabase, id: string): Promise<BroadcastDto> {
  const row = await findBroadcast(db, id)
  if (!row) throw new NotFoundError('Kiriman email tidak ditemukan')
  return (await toBroadcastDtos(db, [row]))[0]
}

export async function getBroadcastOverview(
  bindings: RuntimeBindings
): Promise<BroadcastOverviewDto> {
  const db = requireDb(bindings)
  const [allOwners, productUpdateOwners, rows] = await Promise.all([
    countEligibleOwners(db, 'service_info'),
    countEligibleOwners(db, 'product_update'),
    listRecentBroadcasts(db, RECENT_LIMIT)
  ])
  return {
    audience: {
      maintenance: allOwners,
      service_info: allOwners,
      product_update: productUpdateOwners
    },
    items: await toBroadcastDtos(db, rows)
  }
}

export async function sendBroadcastTest(
  actor: AuthActor,
  input: BroadcastContentInput,
  bindings: RuntimeBindings
): Promise<{ sentTo: string }> {
  const message = await renderBroadcastEmail(input, actor.email, bindings)
  await sendEmailWithResend({ ...message, subject: `[Uji] ${message.subject}` }, bindings)
  return { sentTo: actor.email }
}

export async function createBroadcast(
  actor: AuthActor,
  input: CreateBroadcastInput,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<BroadcastDto> {
  const db = requireDb(bindings)
  await verifyAdminReauthPassword(bindings, actor.userId, input.currentPassword)
  const existing = await findBroadcast(db, input.id)
  if (existing) {
    if (existing.subject !== input.subject || existing.message !== input.message) {
      throw new ConflictError(
        'Email sebelumnya sudah masuk antrean dengan isi berbeda. Muat ulang halaman sebelum mengirim lagi.',
        'BROADCAST_ALREADY_CREATED'
      )
    }
    return requireBroadcastDto(db, input.id)
  }
  if ((await countEligibleOwners(db, input.kind)) === 0) {
    throw new BadRequestError(
      'Belum ada pemilik toko terverifikasi yang bisa menerima email ini',
      'BROADCAST_NO_RECIPIENTS'
    )
  }

  await createBroadcastWithDeliveries(
    db,
    { id: input.id, kind: input.kind, subject: input.subject, message: input.message },
    { actorId: actor.userId, actorRole: actor.role, requestId, now: new Date() }
  )
  await deliverBroadcastSafe(input.id, bindings, { maxBatches: 1 })
  return requireBroadcastDto(db, input.id)
}

export async function stopBroadcast(
  actor: AuthActor,
  broadcastId: string,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<BroadcastDto> {
  const db = requireDb(bindings)
  const current = await requireBroadcastDto(db, broadcastId)
  if (current.status !== 'sending') return current
  await cancelBroadcast(db, broadcastId, {
    actorId: actor.userId,
    actorRole: actor.role,
    requestId,
    now: new Date()
  })
  return requireBroadcastDto(db, broadcastId)
}
