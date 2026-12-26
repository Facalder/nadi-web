import { describe, expect, it } from 'vitest'
import { sanitizeEmailUrl } from '@/shared/email-theme'
import {
  buildAccountBanStatusEmail,
  buildAiKillSwitchEmail,
  buildEmailChangedEmail,
  buildHitlProposalEmail,
  buildImportResultEmail,
  buildLowStockAlertEmail,
  buildMemberAccessUpdatedEmail,
  buildMemberPasswordResetEmail,
  buildMemberProvisionedEmail,
  buildOtpEmail,
  buildPasswordChangedEmail,
  buildPeriodicDigestEmail,
  buildPurchaseOrderEmail,
  buildResetPasswordEmail,
  buildShiftVarianceAlertEmail,
  buildTrashPurgeWarningEmail,
  buildVerificationEmail,
  buildWelcomeWorkspaceEmail,
  buildWorkspaceStatusEmail,
  resolveEmailBrandUrls
} from '@/server/mail/templates'
import { AccountBanStatusEmail } from '@/server/mail/templates/account-ban-status'
import { AiKillSwitchEmail } from '@/server/mail/templates/ai-kill-switch'
import { EmailChangedEmail } from '@/server/mail/templates/email-changed'
import { HitlProposalEmail } from '@/server/mail/templates/hitl-proposal'
import { ImportResultEmail } from '@/server/mail/templates/import-result'
import { LowStockAlertEmail } from '@/server/mail/templates/low-stock-alert'
import { MemberAccessUpdatedEmail } from '@/server/mail/templates/member-access-updated'
import { MemberPasswordResetEmail } from '@/server/mail/templates/member-password-reset'
import { MemberProvisionedEmail } from '@/server/mail/templates/member-provisioned'
import { PasswordChangedEmail } from '@/server/mail/templates/password-changed'
import { PeriodicDigestEmail } from '@/server/mail/templates/periodic-digest'
import { PurchaseOrderEmail } from '@/server/mail/templates/purchase-order'
import { ShiftVarianceAlertEmail } from '@/server/mail/templates/shift-variance-alert'
import { TrashPurgeWarningEmail } from '@/server/mail/templates/trash-purge-warning'
import { WelcomeWorkspaceEmail } from '@/server/mail/templates/welcome-workspace'
import { WorkspaceStatusEmail } from '@/server/mail/templates/workspace-status'

const TO = 'owner@nadi.test'
const BASE_URL = 'https://nadi.app'

async function collectAllRenderedEmails() {
  return Promise.all([
    buildVerificationEmail({ to: TO, name: 'Raka', url: `${BASE_URL}/v`, appUrl: BASE_URL }),
    buildResetPasswordEmail({ to: TO, name: 'Raka', url: `${BASE_URL}/r`, appUrl: BASE_URL }),
    buildOtpEmail({
      to: TO,
      name: 'Raka',
      otp: '123456',
      type: 'email-verification',
      appUrl: BASE_URL
    }),
    buildOtpEmail({ to: TO, name: 'Raka', otp: '234567', type: 'sign-in', appUrl: BASE_URL }),
    buildOtpEmail({
      to: TO,
      name: 'Raka',
      otp: '345678',
      type: 'forget-password',
      appUrl: BASE_URL
    }),
    buildOtpEmail({ to: TO, name: 'Raka', otp: '456789', type: 'change-email', appUrl: BASE_URL }),
    buildPasswordChangedEmail({ to: TO, ...PasswordChangedEmail.PreviewProps }),
    buildEmailChangedEmail({ to: TO, ...EmailChangedEmail.PreviewProps }),
    buildWelcomeWorkspaceEmail({ to: TO, ...WelcomeWorkspaceEmail.PreviewProps }),
    buildMemberProvisionedEmail({ to: TO, ...MemberProvisionedEmail.PreviewProps }),
    buildMemberAccessUpdatedEmail({ to: TO, ...MemberAccessUpdatedEmail.PreviewProps }),
    buildMemberPasswordResetEmail({ to: TO, ...MemberPasswordResetEmail.PreviewProps }),
    buildWorkspaceStatusEmail({ to: TO, ...WorkspaceStatusEmail.PreviewProps }),
    buildAccountBanStatusEmail({ to: TO, ...AccountBanStatusEmail.PreviewProps }),
    buildLowStockAlertEmail({ to: TO, ...LowStockAlertEmail.PreviewProps }),
    buildPurchaseOrderEmail({ to: TO, ...PurchaseOrderEmail.PreviewProps }),
    buildImportResultEmail({ to: TO, ...ImportResultEmail.PreviewProps }),
    buildShiftVarianceAlertEmail({ to: TO, ...ShiftVarianceAlertEmail.PreviewProps }),
    buildPeriodicDigestEmail({ to: TO, ...PeriodicDigestEmail.PreviewProps }),
    buildHitlProposalEmail({ to: TO, ...HitlProposalEmail.PreviewProps }),
    buildAiKillSwitchEmail({ to: TO, ...AiKillSwitchEmail.PreviewProps }),
    buildTrashPurgeWarningEmail({ to: TO, ...TrashPurgeWarningEmail.PreviewProps })
  ])
}

describe('Koleksi template React Email nadi-web', () => {
  it('merender seluruh 22 varian email dengan standar desain dan dark mode', async () => {
    const messages = await collectAllRenderedEmails()
    expect(messages).toHaveLength(22)
    for (const msg of messages) {
      expect(msg.subject.length).toBeGreaterThan(5)
      expect(msg.text.trim().length).toBeGreaterThan(20)
      expect(msg.html).toContain('lang="id"')
      expect(msg.html).toContain('name="color-scheme" content="light dark"')
      expect(msg.html).toContain('prefers-color-scheme: dark')
      expect(msg.html).toContain('nadipos-logo-mark.png')
      expect(msg.html).not.toContain('—')
      expect(msg.html).not.toContain('<hr')
      expect(msg.html).not.toContain('#2563eb')
      expect(msg.html).not.toContain('...')
      expect(msg.text).not.toContain('—')
      expect(msg.text).not.toContain('...')
      expect(msg.text).not.toMatch(/\b(anda|workspace|kill switch)\b/i)
    }
  })

  it('menangani sanitasi URL dan resolusi logo HTTPS dengan aman', () => {
    expect(sanitizeEmailUrl('javascript:alert(1)')).toBe('#')
    expect(sanitizeEmailUrl('data:text/html,<script>')).toBe('#')
    expect(sanitizeEmailUrl('https://nadi.app/login')).toBe('https://nadi.app/login')
    expect(sanitizeEmailUrl('mailto:bantuan@nadi.app')).toBe('mailto:bantuan@nadi.app')
    expect(resolveEmailBrandUrls('http://localhost:3000')).toEqual({
      appUrl: 'http://localhost:3000'
    })
    expect(resolveEmailBrandUrls('https://nadi.app/dashboard')).toEqual({
      appUrl: 'https://nadi.app',
      logoUrl: 'https://nadi.app/nadipos-logo-mark.png'
    })
  })
})
