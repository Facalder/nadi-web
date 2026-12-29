import 'server-only'
import { createElement } from 'react'
import { getPublicEnv } from '@/shared/env'
import { renderEmailMessage, resolveEmailBrandUrls } from './ops-templates'
import type { EmailMessage } from './resend'
import { EmailChangedEmail, type EmailChangedEmailProps } from './templates/email-changed'
import { OTP_EMAIL_COPY, OtpCodeEmail, type OtpEmailPurpose } from './templates/otp-code'
import { PasswordChangedEmail, type PasswordChangedEmailProps } from './templates/password-changed'
import { ResetPasswordEmail } from './templates/reset-password'
import { VerifyEmail } from './templates/verify-email'
import {
  WorkspaceDeletedEmail,
  type WorkspaceDeletedEmailProps
} from './templates/workspace-deleted'
import {
  WorkspaceDeletionCodeEmail,
  type WorkspaceDeletionCodeEmailProps
} from './templates/workspace-deletion-code'

export async function buildWorkspaceDeletionCodeEmail(
  params: { to: string } & Omit<WorkspaceDeletionCodeEmailProps, 'logoUrl'>
): Promise<EmailMessage> {
  const { to, appUrl, ...rest } = params
  const brand = resolveEmailBrandUrls(appUrl)
  return renderEmailMessage({
    to,
    subject: `Kode hapus toko ${rest.workspaceName}`,
    element: createElement(WorkspaceDeletionCodeEmail, { ...rest, ...brand })
  })
}

export async function buildWorkspaceDeletedEmail(
  params: { to: string } & Omit<WorkspaceDeletedEmailProps, 'logoUrl'>
): Promise<EmailMessage> {
  const { to, appUrl, ...rest } = params
  const retentionDays = rest.retentionDays ?? getPublicEnv().NEXT_PUBLIC_TRASH_RETENTION_DAYS
  const brand = resolveEmailBrandUrls(appUrl)
  return renderEmailMessage({
    to,
    subject: `Toko ${rest.workspaceName} dihapus, bisa dipulihkan ${retentionDays} hari`,
    element: createElement(WorkspaceDeletedEmail, { ...rest, retentionDays, ...brand })
  })
}

export type { OtpEmailPurpose }
export {
  buildAccountBanStatusEmail,
  buildAiKillSwitchEmail,
  buildHitlProposalEmail,
  buildImportResultEmail,
  buildLowStockAlertEmail,
  buildMemberAccessUpdatedEmail,
  buildMemberPasswordResetEmail,
  buildMemberProvisionedEmail,
  buildPeriodicDigestEmail,
  buildPurchaseOrderEmail,
  buildShiftVarianceAlertEmail,
  buildTrashPurgeWarningEmail,
  buildWelcomeWorkspaceEmail,
  buildWorkspaceStatusEmail,
  renderEmailMessage,
  resolveEmailBrandUrls
} from './ops-templates'

export async function buildVerificationEmail(params: {
  to: string
  name: string
  url: string
  appUrl?: string
  expiresInLabel?: string
}): Promise<EmailMessage> {
  const brand = resolveEmailBrandUrls(params.appUrl)
  return renderEmailMessage({
    to: params.to,
    subject: 'Aktifkan akun Nadi Web kamu',
    element: createElement(VerifyEmail, {
      name: params.name,
      url: params.url,
      expiresInLabel: params.expiresInLabel ?? '24 jam',
      ...brand
    })
  })
}

export async function buildResetPasswordEmail(params: {
  to: string
  name: string
  url: string
  appUrl?: string
  expiresInLabel?: string
}): Promise<EmailMessage> {
  const brand = resolveEmailBrandUrls(params.appUrl)
  return renderEmailMessage({
    to: params.to,
    subject: 'Buat kata sandi baru akun Nadi Web',
    element: createElement(ResetPasswordEmail, {
      name: params.name,
      url: params.url,
      expiresInLabel: params.expiresInLabel ?? '4 jam',
      ...brand
    })
  })
}

export async function buildOtpEmail(params: {
  to: string
  name: string
  otp: string
  type: OtpEmailPurpose
  appUrl?: string
  expiresInLabel?: string
}): Promise<EmailMessage> {
  const brand = resolveEmailBrandUrls(params.appUrl)
  const copy = OTP_EMAIL_COPY[params.type]
  return renderEmailMessage({
    to: params.to,
    subject: `${copy.subject}: ${params.otp}`,
    element: createElement(OtpCodeEmail, {
      name: params.name,
      otp: params.otp,
      purpose: params.type,
      expiresInLabel: params.expiresInLabel ?? '10 menit',
      ...brand
    })
  })
}

export async function buildPasswordChangedEmail(
  params: { to: string } & Omit<PasswordChangedEmailProps, 'logoUrl'>
): Promise<EmailMessage> {
  const { to, appUrl, ...rest } = params
  const brand = resolveEmailBrandUrls(appUrl)
  return renderEmailMessage({
    to,
    subject: 'Kata sandi akun Nadi Web berhasil diperbarui',
    element: createElement(PasswordChangedEmail, { ...rest, ...brand })
  })
}

export async function buildEmailChangedEmail(
  params: { to: string } & Omit<EmailChangedEmailProps, 'logoUrl'>
): Promise<EmailMessage> {
  const { to, appUrl, ...rest } = params
  const brand = resolveEmailBrandUrls(appUrl)
  const subject =
    rest.audience === 'previous_address'
      ? 'Alamat email akun Nadi Web telah diubah'
      : 'Email baru akun Nadi Web siap digunakan'
  return renderEmailMessage({
    to,
    subject,
    element: createElement(EmailChangedEmail, { ...rest, ...brand })
  })
}
