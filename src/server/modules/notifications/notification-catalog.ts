import 'server-only'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AppDatabase } from '@/server/db/client'
import { getServerEnv } from '@/server/env'
import { getLogger } from '@/server/logging/logger'
import { buildAiKillSwitchEmail, buildHitlProposalEmail } from '@/server/mail/ops-templates'
import { sendEmailWithResend } from '@/server/mail/resend'
import { APP_CONSTANTS } from '@/shared/constants'
import { NOTIFICATION_CATEGORIES, type NotificationCategory } from '@/shared/enums'
import type { NotificationEmailStatus } from '@/shared/media-notification-schemas'
import { buildDashboardEntryHref, DASHBOARD_SUBPATHS } from '@/shared/routes'
import { findActiveOwnerEmailRecipient } from './notification-prefs-queries'
import type { EmitNotificationInput, NotificationEvent } from './notifications.types'

const LOW_STOCK_DEDUP_MS = 15 * 60_000

export function parseMutedCategoriesJson(raw: string | null): NotificationCategory[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed)
      ? NOTIFICATION_CATEGORIES.filter((category) => parsed.includes(category))
      : []
  } catch {
    return []
  }
}

function buildCoreNotification(event: NotificationEvent): EmitNotificationInput | null {
  switch (event.eventKey) {
    case 'pos.kitchen_order_created':
      return {
        workspaceId: event.workspaceId,
        permissionScope: 'pos:kitchen',
        category: 'pos_kitchen',
        severity: 'info',
        eventKey: event.eventKey,
        sourceModule: 'pos',
        requestId: event.requestId ?? null,
        title: `Pesanan dapur baru ${event.receiptNo}`,
        body: `${event.kitchenItemCount} item menunggu dibuat di antrean dapur.`,
        actionUrl: buildDashboardEntryHref(DASHBOARD_SUBPATHS.KITCHEN),
        entityType: 'pos_transaction',
        entityId: event.txId
      }
    case 'stock.low_threshold_reached':
      return {
        workspaceId: event.workspaceId,
        permissionScope: 'products:read',
        category: 'stock_alert',
        severity: 'warning',
        eventKey: event.eventKey,
        sourceModule: 'pos',
        dedupKey: `stock_low:${event.workspaceId}`,
        dedupWindowMs: LOW_STOCK_DEDUP_MS,
        requestId: event.requestId ?? null,
        title: 'Stok menipis',
        body: `Transaksi ${event.receiptNo} membuat beberapa stok mencapai batas minimum.`,
        actionUrl: buildDashboardEntryHref(DASHBOARD_SUBPATHS.PRODUCTS),
        entityType: 'pos_transaction',
        entityId: event.txId
      }
    case 'hitl.auto_orders_created':
      return {
        workspaceId: event.workspaceId,
        permissionScope: 'ai:read',
        category: 'ai_approval',
        severity: 'info',
        eventKey: event.eventKey,
        sourceModule: 'hitl',
        requestId: event.requestId ?? null,
        title: `Asisten membuat ${event.autoOrders} pesanan belanja`,
        body: 'Kirim ke pemasok lewat WhatsApp, atau batalkan kalau tidak perlu.',
        actionUrl: buildDashboardEntryHref(DASHBOARD_SUBPATHS.PURCHASE_ORDERS),
        entityType: 'ai_agent_run',
        entityId: event.runId
      }
    case 'hitl.insight_recorded':
      return {
        workspaceId: event.workspaceId,
        permissionScope: 'ai:read',
        category: 'ai_approval',
        severity: event.severity,
        eventKey: event.eventKey,
        sourceModule: 'hitl',
        requestId: event.requestId ?? null,
        title: event.title,
        body: event.summaryText,
        actionUrl: buildDashboardEntryHref(DASHBOARD_SUBPATHS.APPROVAL_HISTORY),
        entityType: 'ai_agent_run',
        entityId: event.runId
      }
    case 'hitl.proposals_pending':
      return {
        workspaceId: event.workspaceId,
        permissionScope: 'ai:read',
        category: 'ai_approval',
        severity: 'warning',
        eventKey: event.eventKey,
        sourceModule: 'hitl',
        requestId: event.requestId ?? null,
        title: `${event.pendingCount} keputusan menunggu kamu`,
        body: event.previewTitles.slice(0, 3).join(', '),
        actionUrl: buildDashboardEntryHref(DASHBOARD_SUBPATHS.APPROVALS),
        entityType: 'ai_agent_run',
        entityId: event.runId
      }
    default:
      return null
  }
}

export function buildNotificationFromEvent(event: NotificationEvent): EmitNotificationInput {
  const core = buildCoreNotification(event)
  if (core) return core
  switch (event.eventKey) {
    case 'import.completed':
      return {
        workspaceId: event.workspaceId,
        permissionScope: 'imports:manage',
        category: 'import',
        severity: event.status === 'failed' ? 'warning' : 'info',
        eventKey: event.eventKey,
        sourceModule: 'imports',
        requestId: event.requestId ?? null,
        title: event.status === 'failed' ? 'Impor data perlu diperiksa' : 'Impor data selesai',
        body:
          event.status === 'failed'
            ? `${event.filename}: ${event.failedRows} dari ${event.totalRows} baris gagal divalidasi.`
            : `${event.filename}: ${event.totalRows} baris berhasil divalidasi.`,
        actionUrl: buildDashboardEntryHref(DASHBOARD_SUBPATHS.IMPORTS),
        entityType: 'data_import',
        entityId: event.importId
      }
    case 'governance.kill_switch_activated':
      return {
        workspaceId: event.workspaceId,
        permissionScope: 'ai:read',
        category: 'system',
        severity: 'critical',
        eventKey: event.eventKey,
        sourceModule: 'governance',
        requestId: event.requestId ?? null,
        title: 'Asisten AI dihentikan sementara',
        body: `${event.actorName} mengaktifkan penghentian darurat (${event.haltedProposalsCount} saran ditahan).`,
        actionUrl: buildDashboardEntryHref(DASHBOARD_SUBPATHS.SETTINGS),
        entityType: 'workspace_ai_policy',
        entityId: event.workspaceId
      }
    case 'governance.kill_switch_resumed':
      return {
        workspaceId: event.workspaceId,
        permissionScope: 'ai:read',
        category: 'system',
        severity: 'info',
        eventKey: event.eventKey,
        sourceModule: 'governance',
        requestId: event.requestId ?? null,
        title: 'Asisten AI diaktifkan kembali',
        body: `${event.actorName} mengaktifkan kembali pemeriksaan otomatis asisten.`,
        actionUrl: buildDashboardEntryHref(DASHBOARD_SUBPATHS.SETTINGS),
        entityType: 'workspace_ai_policy',
        entityId: event.workspaceId
      }
    case 'member.access_updated':
      return {
        workspaceId: event.workspaceId,
        recipientUserId: event.recipientUserId,
        category: 'system',
        severity: 'info',
        eventKey: event.eventKey,
        sourceModule: 'members',
        requestId: event.requestId ?? null,
        title: 'Akses akun diperbarui',
        body: event.summary,
        actionUrl: buildDashboardEntryHref(DASHBOARD_SUBPATHS.SETTINGS),
        entityType: 'workspace_member',
        entityId: event.memberId
      }
    case 'member.password_reset':
      return {
        workspaceId: event.workspaceId,
        recipientUserId: event.recipientUserId,
        category: 'system',
        severity: 'warning',
        eventKey: event.eventKey,
        sourceModule: 'members',
        requestId: event.requestId ?? null,
        title: 'Kata sandi sementara dibuat',
        body: 'Pengelola toko mengatur ulang kata sandimu. Segera ganti setelah masuk.',
        actionUrl: buildDashboardEntryHref(DASHBOARD_SUBPATHS.SETTINGS),
        entityType: 'workspace_member',
        entityId: event.memberId
      }
    case 'member.removed':
    default:
      return {
        workspaceId: event.workspaceId,
        permissionScope: 'members:read',
        category: 'system',
        severity: 'info',
        eventKey: 'member.removed',
        sourceModule: 'members',
        requestId: event.requestId ?? null,
        title: 'Anggota tim dihapus',
        body: `${'memberName' in event ? event.memberName : 'Anggota'} telah dipindahkan ke sampah dan aksesnya dicabut.`,
        actionUrl: buildDashboardEntryHref(DASHBOARD_SUBPATHS.SETTINGS),
        entityType: 'workspace_member',
        entityId: 'memberId' in event ? event.memberId : null
      }
  }
}

export async function deliverEventEmail(
  db: AppDatabase,
  event: NotificationEvent,
  category: NotificationCategory,
  bindings: RuntimeBindings
): Promise<NotificationEmailStatus> {
  if (
    event.eventKey !== 'hitl.proposals_pending' &&
    event.eventKey !== 'governance.kill_switch_activated'
  ) {
    return 'none'
  }
  if (event.eventKey === 'hitl.proposals_pending' && (!event.emailOwner || !event.firstProposal)) {
    return 'none'
  }
  const owner = await findActiveOwnerEmailRecipient(db, event.workspaceId)
  if (!owner) return 'none'
  if (parseMutedCategoriesJson(owner.mutedCategoriesJson).includes(category)) {
    return 'muted'
  }

  const env = getServerEnv(bindings as unknown as Record<string, unknown>)
  const appUrl = env.BETTER_AUTH_URL
  try {
    if (event.eventKey === 'hitl.proposals_pending' && event.firstProposal) {
      const others = event.pendingCount - 1
      const now = event.now ?? new Date()
      await sendEmailWithResend(
        await buildHitlProposalEmail({
          to: owner.email,
          recipientName: owner.name,
          workspaceName: owner.workspaceName,
          proposalTitle:
            others > 0
              ? `${event.firstProposal.title} (dan ${others} lainnya)`
              : event.firstProposal.title,
          actionTypeLabel: event.firstProposal.actionTypeLabel,
          riskTier: event.firstProposal.riskTier,
          rationaleSummary: event.firstProposal.rationaleSummary,
          estimatedImpactIdr: event.firstProposal.estimatedImpactIdr,
          expiresAt: new Date(
            now.getTime() + APP_CONSTANTS.PROPOSAL_TTL_HOURS * 3_600_000
          ).toISOString(),
          reviewUrl: new URL(
            buildDashboardEntryHref(DASHBOARD_SUBPATHS.APPROVALS),
            appUrl
          ).toString(),
          appUrl
        }),
        bindings
      )
      return 'sent'
    }
    if (event.eventKey === 'governance.kill_switch_activated') {
      await sendEmailWithResend(
        await buildAiKillSwitchEmail({
          to: owner.email,
          recipientName: owner.name,
          workspaceName: owner.workspaceName,
          state: 'activated',
          triggeredByName: event.actorName,
          triggeredAt: new Date().toISOString(),
          reason: event.reason,
          haltedProposalsCount: event.haltedProposalsCount,
          governanceUrl: new URL(
            buildDashboardEntryHref(DASHBOARD_SUBPATHS.SETTINGS),
            appUrl
          ).toString(),
          appUrl
        }),
        bindings
      )
      return 'sent'
    }
    return 'none'
  } catch (error) {
    getLogger().warn(
      { err: error, workspaceId: event.workspaceId, eventKey: event.eventKey },
      'Gagal mengirim email notifikasi'
    )
    return 'failed'
  }
}
