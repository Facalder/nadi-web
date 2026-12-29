import 'server-only'
import { ForbiddenError, NotFoundError } from '@/server/api/errors'
import { requireDb } from '@/server/api/module-helpers'
import { isUserBanned } from '@/server/auth/better-auth-hooks'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import { getServerEnv } from '@/server/env'
import { getLogger } from '@/server/logging/logger'
import { buildAccountBanStatusEmail } from '@/server/mail/ops-templates'
import { sendEmailWithResend } from '@/server/mail/resend'
import {
  getEffectivePlatformControls,
  verifyAdminReauthPassword
} from '@/server/modules/platform/platform.service'
import { APP_CONSTANTS } from '@/shared/constants'
import type { UpdateUserAccessInput } from '@/shared/monitoring-schemas'
import { ROUTES } from '@/shared/routes'
import { findAccountForAccess, updateAccountAccessBatch } from './auth-bans.repository'
import type { AuthActor } from './auth.types'

async function notifyAccountAccess(
  account: { name: string; email: string },
  blocked: boolean,
  reason: string,
  bindings: RuntimeBindings,
  now: Date
): Promise<void> {
  if (account.email.endsWith(APP_CONSTANTS.SYNTHETIC_LOGIN_DOMAIN)) return
  try {
    const appUrl = getServerEnv(bindings).BETTER_AUTH_URL
    const controls = await getEffectivePlatformControls(bindings, now)
    const message = await buildAccountBanStatusEmail({
      to: account.email,
      name: account.name,
      status: blocked ? 'banned' : 'unbanned',
      reason: blocked ? reason : null,
      updatedAt: now.toISOString(),
      loginUrl: new URL(ROUTES.LOGIN, appUrl || 'http://localhost:3000').toString(),
      supportEmail: controls.supportEmail ?? undefined,
      appUrl
    })
    await sendEmailWithResend(message, bindings)
  } catch (error) {
    getLogger().warn({ err: error }, 'Email perubahan akses akun gagal dikirim')
  }
}

export async function updateAccountAccess(
  actor: AuthActor,
  userId: string,
  input: UpdateUserAccessInput,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<{ userId: string; blocked: boolean }> {
  const db = requireDb(bindings)
  const account = await findAccountForAccess(db, userId)
  if (!account) {
    throw new NotFoundError('Akun tidak ditemukan', 'USER_NOT_FOUND')
  }
  if (account.role === 'super_admin') {
    throw new ForbiddenError('Akun admin tidak bisa diblokir dari sini', 'ADMIN_ACCOUNT_PROTECTED')
  }
  await verifyAdminReauthPassword(bindings, actor.userId, input.currentPassword)

  const now = new Date()
  const blocked = input.action === 'block'
  if (isUserBanned(account, now) === blocked) {
    return { userId, blocked }
  }
  await updateAccountAccessBatch(db, {
    userId,
    blocked,
    reason: input.reason,
    actorId: actor.userId,
    actorRole: actor.role,
    requestId,
    now
  })
  await notifyAccountAccess(account, blocked, input.reason, bindings, now)
  return { userId, blocked }
}
