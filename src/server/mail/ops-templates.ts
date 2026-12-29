import 'server-only'
import { createElement, type ReactElement } from 'react'
import type { EmailMessage } from './resend'
import {
  AccountBanStatusEmail,
  type AccountBanStatusEmailProps
} from './templates/account-ban-status'
import { AiKillSwitchEmail, type AiKillSwitchEmailProps } from './templates/ai-kill-switch'
import { HitlProposalEmail, type HitlProposalEmailProps } from './templates/hitl-proposal'
import { ImportResultEmail, type ImportResultEmailProps } from './templates/import-result'
import { LowStockAlertEmail, type LowStockAlertEmailProps } from './templates/low-stock-alert'
import {
  MemberAccessUpdatedEmail,
  type MemberAccessUpdatedEmailProps
} from './templates/member-access-updated'
import {
  MemberPasswordResetEmail,
  type MemberPasswordResetEmailProps
} from './templates/member-password-reset'
import {
  MemberProvisionedEmail,
  type MemberProvisionedEmailProps
} from './templates/member-provisioned'
import { PlatformAlertEmail, type PlatformAlertEmailProps } from './templates/platform-alert'
import { PeriodicDigestEmail, type PeriodicDigestEmailProps } from './templates/periodic-digest'
import { PurchaseOrderEmail, type PurchaseOrderEmailProps } from './templates/purchase-order'
import {
  ShiftVarianceAlertEmail,
  type ShiftVarianceAlertEmailProps
} from './templates/shift-variance-alert'
import {
  TrashPurgeWarningEmail,
  type TrashPurgeWarningEmailProps
} from './templates/trash-purge-warning'
import {
  WelcomeWorkspaceEmail,
  type WelcomeWorkspaceEmailProps
} from './templates/welcome-workspace'
import { WorkspaceStatusEmail, type WorkspaceStatusEmailProps } from './templates/workspace-status'

export function resolveEmailBrandUrls(appUrl?: string): { appUrl?: string; logoUrl?: string } {
  const trimmed = appUrl?.trim()
  if (!trimmed) {
    return {}
  }
  try {
    const parsed = new URL(trimmed)
    const origin = parsed.origin
    if (parsed.protocol === 'https:') {
      return { appUrl: origin, logoUrl: `${origin}/nadipos-logo-mark.png` }
    }
    return { appUrl: origin }
  } catch {
    return {}
  }
}

export async function renderEmailMessage(params: {
  to: string
  subject: string
  element: ReactElement
}): Promise<EmailMessage> {
  const { render } = await import('react-email')
  const [html, text] = await Promise.all([
    render(params.element),
    render(params.element, { plainText: true })
  ])
  return {
    to: params.to,
    subject: params.subject,
    html,
    text
  }
}

export async function buildWelcomeWorkspaceEmail(
  params: { to: string } & Omit<WelcomeWorkspaceEmailProps, 'logoUrl'>
): Promise<EmailMessage> {
  const { to, appUrl, ...rest } = params
  const brand = resolveEmailBrandUrls(appUrl)
  return renderEmailMessage({
    to,
    subject: `Toko ${rest.workspaceName} siap dipakai di Nadi Web`,
    element: createElement(WelcomeWorkspaceEmail, { ...rest, ...brand })
  })
}

export async function buildMemberProvisionedEmail(
  params: { to: string } & Omit<MemberProvisionedEmailProps, 'logoUrl'>
): Promise<EmailMessage> {
  const { to, appUrl, ...rest } = params
  const brand = resolveEmailBrandUrls(appUrl)
  return renderEmailMessage({
    to,
    subject: `Akun tim kamu di ${rest.workspaceName} sudah siap`,
    element: createElement(MemberProvisionedEmail, { ...rest, ...brand })
  })
}

export async function buildMemberAccessUpdatedEmail(
  params: { to: string } & Omit<MemberAccessUpdatedEmailProps, 'logoUrl'>
): Promise<EmailMessage> {
  const { to, appUrl, ...rest } = params
  const brand = resolveEmailBrandUrls(appUrl)
  const subjectByType: Record<MemberAccessUpdatedEmailProps['changeType'], string> = {
    role_changed: `Peran kamu di ${rest.workspaceName} diperbarui`,
    deactivated: `Akses kamu ke ${rest.workspaceName} dinonaktifkan`,
    reactivated: `Akses kamu ke ${rest.workspaceName} aktif kembali`,
    removed: `Keanggotaan kamu di ${rest.workspaceName} berakhir`
  }
  return renderEmailMessage({
    to,
    subject: subjectByType[rest.changeType],
    element: createElement(MemberAccessUpdatedEmail, { ...rest, ...brand })
  })
}

export async function buildMemberPasswordResetEmail(
  params: { to: string } & Omit<MemberPasswordResetEmailProps, 'logoUrl'>
): Promise<EmailMessage> {
  const { to, appUrl, ...rest } = params
  const brand = resolveEmailBrandUrls(appUrl)
  return renderEmailMessage({
    to,
    subject: `Kata sandi akun kamu di ${rest.workspaceName} di-reset`,
    element: createElement(MemberPasswordResetEmail, { ...rest, ...brand })
  })
}

export async function buildWorkspaceStatusEmail(
  params: { to: string } & Omit<WorkspaceStatusEmailProps, 'logoUrl'>
): Promise<EmailMessage> {
  const { to, appUrl, ...rest } = params
  const brand = resolveEmailBrandUrls(appUrl)
  const subject =
    rest.status === 'suspended'
      ? `Toko ${rest.workspaceName} ditangguhkan sementara`
      : `Toko ${rest.workspaceName} aktif kembali`
  return renderEmailMessage({
    to,
    subject,
    element: createElement(WorkspaceStatusEmail, { ...rest, ...brand })
  })
}

export async function buildAccountBanStatusEmail(
  params: { to: string } & Omit<AccountBanStatusEmailProps, 'logoUrl'>
): Promise<EmailMessage> {
  const { to, appUrl, ...rest } = params
  const brand = resolveEmailBrandUrls(appUrl)
  const subject =
    rest.status === 'banned'
      ? 'Akses akun Nadi Web dibatasi sementara'
      : 'Akses akun Nadi Web dipulihkan'
  return renderEmailMessage({
    to,
    subject,
    element: createElement(AccountBanStatusEmail, { ...rest, ...brand })
  })
}

export async function buildLowStockAlertEmail(
  params: { to: string } & Omit<LowStockAlertEmailProps, 'logoUrl'>
): Promise<EmailMessage> {
  const { to, appUrl, ...rest } = params
  const brand = resolveEmailBrandUrls(appUrl)
  return renderEmailMessage({
    to,
    subject: `${rest.items.length} bahan/menu di ${rest.workspaceName} perlu dibeli ulang`,
    element: createElement(LowStockAlertEmail, { ...rest, ...brand })
  })
}

export async function buildPurchaseOrderEmail(
  params: { to: string } & Omit<PurchaseOrderEmailProps, 'logoUrl'>
): Promise<EmailMessage> {
  const { to, appUrl, ...rest } = params
  const brand = resolveEmailBrandUrls(appUrl)
  const labelByStatus: Record<PurchaseOrderEmailProps['status'], string> = {
    issued: 'diterbitkan',
    received: 'diterima',
    cancelled: 'dibatalkan'
  }
  return renderEmailMessage({
    to,
    subject: `Belanja Stok ${rest.poNumber} ${labelByStatus[rest.status]} (${rest.workspaceName})`,
    element: createElement(PurchaseOrderEmail, { ...rest, ...brand })
  })
}

export async function buildImportResultEmail(
  params: { to: string } & Omit<ImportResultEmailProps, 'logoUrl'>
): Promise<EmailMessage> {
  const { to, appUrl, ...rest } = params
  const brand = resolveEmailBrandUrls(appUrl)
  const subject =
    rest.status === 'committed'
      ? `Impor ${rest.fileName} selesai`
      : `Impor ${rest.fileName} perlu diperbaiki`
  return renderEmailMessage({
    to,
    subject,
    element: createElement(ImportResultEmail, { ...rest, ...brand })
  })
}

export async function buildShiftVarianceAlertEmail(
  params: { to: string } & Omit<ShiftVarianceAlertEmailProps, 'logoUrl'>
): Promise<EmailMessage> {
  const { to, appUrl, ...rest } = params
  const brand = resolveEmailBrandUrls(appUrl)
  return renderEmailMessage({
    to,
    subject: `Selisih kas shift ${rest.cashierName} (${rest.workspaceName})`,
    element: createElement(ShiftVarianceAlertEmail, { ...rest, ...brand })
  })
}

export async function buildPeriodicDigestEmail(
  params: { to: string } & Omit<PeriodicDigestEmailProps, 'logoUrl'>
): Promise<EmailMessage> {
  const { to, appUrl, ...rest } = params
  const brand = resolveEmailBrandUrls(appUrl)
  const labelByPeriod: Record<PeriodicDigestEmailProps['period'], string> = {
    daily: 'Harian',
    weekly: 'Mingguan',
    monthly: 'Bulanan',
    yearly: 'Tahunan'
  }
  return renderEmailMessage({
    to,
    subject: `Ringkasan ${labelByPeriod[rest.period]} ${rest.workspaceName}: ${rest.periodLabel}`,
    element: createElement(PeriodicDigestEmail, { ...rest, ...brand })
  })
}

export async function buildHitlProposalEmail(
  params: { to: string } & Omit<HitlProposalEmailProps, 'logoUrl'>
): Promise<EmailMessage> {
  const { to, appUrl, ...rest } = params
  const brand = resolveEmailBrandUrls(appUrl)
  return renderEmailMessage({
    to,
    subject: `Menunggu persetujuan: ${rest.proposalTitle}`,
    element: createElement(HitlProposalEmail, { ...rest, ...brand })
  })
}

export async function buildAiKillSwitchEmail(
  params: { to: string } & Omit<AiKillSwitchEmailProps, 'logoUrl'>
): Promise<EmailMessage> {
  const { to, appUrl, ...rest } = params
  const brand = resolveEmailBrandUrls(appUrl)
  const subject =
    rest.state === 'activated'
      ? `Otomatisasi ${rest.workspaceName} dihentikan sementara`
      : `Otomatisasi ${rest.workspaceName} dilanjutkan`
  return renderEmailMessage({
    to,
    subject,
    element: createElement(AiKillSwitchEmail, { ...rest, ...brand })
  })
}

export async function buildTrashPurgeWarningEmail(
  params: { to: string } & Omit<TrashPurgeWarningEmailProps, 'logoUrl'>
): Promise<EmailMessage> {
  const { to, appUrl, ...rest } = params
  const brand = resolveEmailBrandUrls(appUrl)
  return renderEmailMessage({
    to,
    subject: `${rest.items.length} data di Sampah ${rest.workspaceName} akan dihapus permanen`,
    element: createElement(TrashPurgeWarningEmail, { ...rest, ...brand })
  })
}

export async function buildPlatformAlertEmail(
  params: { to: string } & Omit<PlatformAlertEmailProps, 'logoUrl'>
): Promise<EmailMessage> {
  const { to, appUrl, ...rest } = params
  const brand = resolveEmailBrandUrls(appUrl)
  const [first] = rest.incidents
  const total = rest.incidents.length + rest.hiddenCount
  const urgency = rest.incidents.some((incident) => incident.severity === 'critical')
    ? 'Kritis: '
    : ''
  const topic = total === 1 && first ? first.title : `${total} masalah perlu kamu cek di Nadi`
  return renderEmailMessage({
    to,
    subject: `${urgency}${topic}`.replace(/[\r\n]+/g, ' ').slice(0, 150),
    element: createElement(PlatformAlertEmail, { ...rest, ...brand })
  })
}
