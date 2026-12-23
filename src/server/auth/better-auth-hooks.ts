import 'server-only'
import { APIError } from 'better-auth'
import { and, asc, eq, isNull } from 'drizzle-orm'
import { getCacheStore } from '@/server/cache'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AppDatabase } from '@/server/db/client'
import { user, verification, workspaceMembers, workspaces } from '@/server/db/schema'
import { getLogger } from '@/server/logging/logger'
import { sendEmailWithResend } from '@/server/mail/resend'
import { buildOtpEmail, type OtpEmailPurpose } from '@/server/mail/templates'
import { APP_CONSTANTS } from '@/shared/constants'
import { getPublicEnv } from '@/shared/env'

export const OTP_RESEND_COOLDOWN_SECONDS = 60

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

  await sendEmailWithResend(
    await buildOtpEmail({
      to: normalizedEmail,
      name: record.name,
      otp: params.otp,
      type: params.type,
      appUrl: getPublicEnv().NEXT_PUBLIC_APP_URL
    }),
    params.bindings
  )

  try {
    await getCacheStore(params.bindings.CACHE_KV, params.bindings).set(
      buildOtpCooldownKey(params.type, normalizedEmail),
      Date.now() + OTP_RESEND_COOLDOWN_SECONDS * 1000,
      OTP_RESEND_COOLDOWN_SECONDS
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

export function buildAuthDatabaseHooks(db: AppDatabase) {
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
            await db
              .update(user)
              .set({ mustChangePassword: false, updatedAt: new Date() })
              .where(eq(user.id, updatedAccount.userId))
          }
        }
      }
    }
  }
}
