import 'server-only'
import { APIError } from 'better-auth'
import { and, asc, eq, isNull } from 'drizzle-orm'
import { getCacheStore } from '@/server/cache'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AppDatabase } from '@/server/db/client'
import { user, verification, workspaceMembers, workspaces } from '@/server/db/schema'
import { getServerEnv } from '@/server/env'
import { getLogger } from '@/server/logging/logger'
import { sendEmailWithResend } from '@/server/mail/resend'
import {
  buildOtpEmail,
  buildPasswordChangedEmail,
  type OtpEmailPurpose
} from '@/server/mail/templates'
import { acquireAtomicCooldown } from '@/server/rate-limit/d1-store'
import { APP_CONSTANTS } from '@/shared/constants'
import { ROUTES } from '@/shared/routes'
import { formatDurationLabelId, getPublicEnv } from '@/shared/env'

export function getOtpResendCooldownSeconds(): number {
  return getPublicEnv().NEXT_PUBLIC_OTP_RESEND_COOLDOWN_SECONDS
}

export function buildOtpCooldownKey(type: OtpEmailPurpose, email: string): string {
  return `otp-cooldown:${type}:${email.trim().toLowerCase()}`
}

export function isUserBanned(
  record: { banned?: boolean | null; banExpires?: Date | string | null } | null | undefined,
  now = new Date()
): boolean {
  if (!record?.banned) {
    return false
  }
  if (!record.banExpires) {
    return true
  }
  return new Date(record.banExpires) > now
}

export async function resolveDefaultWorkspaceId(
  db: AppDatabase,
  userId: string
): Promise<string | null> {
  const rows = await db
    .select({ workspaceId: workspaceMembers.workspaceId })
    .from(workspaceMembers)
    .innerJoin(workspaces, eq(workspaceMembers.workspaceId, workspaces.id))
    .where(
      and(
        eq(workspaceMembers.userId, userId),
        eq(workspaceMembers.isActive, true),
        isNull(workspaceMembers.deletedAt),
        eq(workspaces.status, 'active'),
        isNull(workspaces.deletedAt)
      )
    )
    .orderBy(asc(workspaceMembers.joinedAt))
    .limit(1)
  return rows[0]?.workspaceId ?? null
}

async function validateSessionUser(db: AppDatabase, userId: string): Promise<void> {
  const rows = await db
    .select({
      id: user.id,
      role: user.role,
      emailVerified: user.emailVerified,
      provisionedBy: user.provisionedBy,
      banned: user.banned,
      banExpires: user.banExpires,
      deletedAt: user.deletedAt
    })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1)

  const record = rows[0]
  if (!record || record.deletedAt !== null) {
    throw APIError.from('UNAUTHORIZED', {
      code: 'ACCOUNT_DELETED',
      message: 'Akun sudah dihapus atau tidak aktif'
    })
  }
  if (isUserBanned(record)) {
    throw APIError.from('FORBIDDEN', {
      code: 'USER_BANNED',
      message: 'Akun sedang diblokir sementara'
    })
  }
  if (!record.emailVerified && !record.provisionedBy && record.role !== 'super_admin') {
    throw APIError.from('FORBIDDEN', {
      code: 'EMAIL_NOT_VERIFIED',
      message: 'Email wajib diaktifkan lewat tautan atau kode verifikasi sebelum masuk'
    })
  }
}

export async function handleSendVerificationOtp(params: {
  db: AppDatabase
  bindings: RuntimeBindings
  email: string
  otp: string
  type: OtpEmailPurpose
}): Promise<void> {
  const normalizedEmail = params.email.trim().toLowerCase()
  const otpIdentifier = `${params.type}-otp-${normalizedEmail}`
  if (normalizedEmail.endsWith(APP_CONSTANTS.SYNTHETIC_LOGIN_DOMAIN)) {
    await params.db.delete(verification).where(eq(verification.identifier, otpIdentifier))
    return
  }

  const rows = await params.db
    .select({
      name: user.name,
      emailVerified: user.emailVerified,
      banned: user.banned,
      banExpires: user.banExpires,
      deletedAt: user.deletedAt
    })
    .from(user)
    .where(eq(user.email, normalizedEmail))
    .limit(1)

  const record = rows[0]
  const needsVerifiedForSignIn = params.type === 'sign-in' && !record?.emailVerified
  const alreadyVerifiedForActivation =
    params.type === 'email-verification' && Boolean(record?.emailVerified)
  if (
    !record ||
    record.deletedAt !== null ||
    isUserBanned(record) ||
    needsVerifiedForSignIn ||
    alreadyVerifiedForActivation
  ) {
    await params.db.delete(verification).where(eq(verification.identifier, otpIdentifier))
    return
  }

  const serverEnv = getServerEnv(params.bindings)
  const cooldownSeconds = getOtpResendCooldownSeconds()
  await sendEmailWithResend(
    await buildOtpEmail({
      to: normalizedEmail,
      name: record.name,
      otp: params.otp,
      type: params.type,
      appUrl: getPublicEnv().NEXT_PUBLIC_APP_URL,
      expiresInLabel: formatDurationLabelId(serverEnv.AUTH_OTP_EXPIRES_IN_SECONDS)
    }),
    params.bindings
  )

  const cooldownKey = buildOtpCooldownKey(params.type, normalizedEmail)
  if (params.bindings.DB) {
    try {
      await acquireAtomicCooldown(params.bindings.DB, cooldownKey, cooldownSeconds * 1000)
    } catch (error) {
      getLogger().warn({ err: error }, 'Gagal menulis cooldown OTP ke D1')
    }
  }
  try {
    await getCacheStore(params.bindings.CACHE_KV, params.bindings).set(
      cooldownKey,
      Date.now() + cooldownSeconds * 1000,
      cooldownSeconds
    )
  } catch (error) {
    getLogger().warn({ err: error }, 'Gagal menulis cooldown OTP ke cache')
  }
}

export function buildUserAdditionalFields() {
  return {
    role: { type: 'string' as const, required: false, defaultValue: 'user', input: false },
    mustChangePassword: {
      type: 'boolean' as const,
      required: false,
      defaultValue: false,
      input: false
    },
    provisionedBy: { type: 'string' as const, required: false, input: false },
    banned: { type: 'boolean' as const, required: false, defaultValue: false, input: false },
    banReason: { type: 'string' as const, required: false, input: false },
    banExpires: { type: 'date' as const, required: false, input: false },
    deletedAt: { type: 'date' as const, required: false, input: false }
  }
}

export async function sendPasswordChangedNotice(params: {
  email: string
  name: string
  source: 'reset_link' | 'first_login' | 'account_settings'
  bindings: RuntimeBindings
}): Promise<void> {
  const email = params.email.trim().toLowerCase()
  if (!email || email.endsWith(APP_CONSTANTS.SYNTHETIC_LOGIN_DOMAIN)) {
    return
  }
  const appUrl = getPublicEnv().NEXT_PUBLIC_APP_URL
  try {
    await sendEmailWithResend(
      await buildPasswordChangedEmail({
        to: email,
        name: params.name,
        changedAt: new Date().toISOString(),
        source: params.source,
        loginUrl: `${appUrl}${ROUTES.LOGIN}`,
        forgotPasswordUrl: `${appUrl}${ROUTES.FORGOT_PASSWORD}`,
        appUrl
      }),
      params.bindings
    )
  } catch (error) {
    getLogger().warn({ err: error }, 'Gagal mengirim email perubahan kata sandi')
  }
}

export function buildAuthDatabaseHooks(db: AppDatabase, bindings: RuntimeBindings) {
  return {
    user: {
      create: {
        before: async (incoming: Record<string, unknown>) => ({
          data: {
            ...incoming,
            role: 'user',
            mustChangePassword: false,
            provisionedBy: null,
            banned: false,
            banReason: null,
            banExpires: null,
            deletedAt: null
          }
        })
      }
    },
    session: {
      create: {
        before: async (incoming: Record<string, unknown> & { userId: string }) => {
          await validateSessionUser(db, incoming.userId)
          const activeWorkspaceId =
            (incoming.activeWorkspaceId as string | null | undefined) ??
            (await resolveDefaultWorkspaceId(db, incoming.userId))
          return {
            data: {
              ...incoming,
              activeWorkspaceId
            }
          }
        }
      }
    },
    account: {
      update: {
        after: async (
          updatedAccount: { providerId?: string; password?: string | null; userId: string },
          context: { path?: string } | null
        ) => {
          if (
            updatedAccount.providerId === 'credential' &&
            updatedAccount.password &&
            context?.path === '/change-password'
          ) {
            const [target] = await Promise.all([
              db
                .select({ email: user.email, name: user.name })
                .from(user)
                .where(eq(user.id, updatedAccount.userId))
                .limit(1),
              db
                .update(user)
                .set({ mustChangePassword: false, updatedAt: new Date() })
                .where(eq(user.id, updatedAccount.userId))
            ])
            if (target[0]) {
              await sendPasswordChangedNotice({
                email: target[0].email,
                name: target[0].name,
                source: 'account_settings',
                bindings
              })
            }
          }
        }
      }
    }
  }
}
