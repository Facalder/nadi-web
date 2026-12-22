import 'server-only'
import { drizzleAdapter } from '@better-auth/drizzle-adapter'
import { betterAuth } from 'better-auth/minimal'
import { emailOTP } from 'better-auth/plugins'
import { eq } from 'drizzle-orm'
import { requireDb } from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import { dbSchema } from '@/server/db/client'
import { auditLogs, user } from '@/server/db/schema'
import { getServerEnv } from '@/server/env'
import { getPublicEnv } from '@/shared/env'
import { APP_CONSTANTS } from '@/shared/constants'
import {
  buildAuthDatabaseHooks,
  buildUserAdditionalFields,
  handleSendVerificationOtp,
  isUserBanned
} from './better-auth-hooks'
import { sendEmailWithResend } from '@/server/mail/resend'
import { buildResetPasswordEmail, buildVerificationEmail } from '@/server/mail/templates'
import { hashPassword, verifyPassword } from './password'

const DEV_FALLBACK_SECRET = 'nadi-dev-better-auth-secret-minimum-32-chars'
const EMAIL_VERIFICATION_EXPIRES_IN_SECONDS = 86400
const PASSWORD_RESET_EXPIRES_IN_SECONDS = 14400
const EMAIL_OTP_EXPIRES_IN_SECONDS = 600
const EMAIL_OTP_MAX_ATTEMPTS = 5

export function createBetterAuth(options: { bindings: RuntimeBindings }) {
  const db = requireDb(options.bindings)
  const env = getServerEnv(options.bindings)
  const publicEnv = getPublicEnv()
  const baseURL = env.BETTER_AUTH_URL.trim() || publicEnv.NEXT_PUBLIC_APP_URL
  const trustedOrigins = Array.from(
    new Set([new URL(baseURL).origin, new URL(publicEnv.NEXT_PUBLIC_APP_URL).origin])
  )

  return betterAuth({
    appName: env.APP_NAME,
    baseURL,
    basePath: '/api/v1/auth',
    secret: env.BETTER_AUTH_SECRET.trim() || DEV_FALLBACK_SECRET,
    trustedOrigins,
    database: drizzleAdapter(db, {
      provider: 'sqlite',
      schema: dbSchema,
      transaction: false
    }),
    rateLimit: { enabled: false },
    advanced: {
      database: { generateId: 'uuid', joins: true },
      ipAddress: {
        ipAddressHeaders: env.TRUST_PROXY_HEADERS ? ['cf-connecting-ip', 'x-forwarded-for'] : []
      },
      useSecureCookies: env.NODE_ENV === 'production'
    },
    session: {
      expiresIn: env.AUTH_SESSION_EXPIRES_IN_SECONDS,
      updateAge: env.AUTH_SESSION_UPDATE_AGE_SECONDS,
      additionalFields: {
        activeWorkspaceId: { type: 'string', required: false, input: false }
      }
    },
    user: {
      additionalFields: buildUserAdditionalFields()
    },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: false,
      autoSignIn: false,
      minPasswordLength: APP_CONSTANTS.MIN_PASSWORD_LENGTH,
      maxPasswordLength: APP_CONSTANTS.MAX_PASSWORD_LENGTH,
      resetPasswordTokenExpiresIn: PASSWORD_RESET_EXPIRES_IN_SECONDS,
      revokeSessionsOnPasswordReset: true,
      password: { hash: hashPassword, verify: verifyPassword },
      sendResetPassword: async ({ user: targetUser, url }) => {
        const record = targetUser as {
          deletedAt?: Date | null
          banned?: boolean | null
          banExpires?: Date | string | null
        }
        if (
          record.deletedAt ||
          isUserBanned(record) ||
          targetUser.email.endsWith(APP_CONSTANTS.SYNTHETIC_LOGIN_DOMAIN)
        ) {
          return
        }
        await sendEmailWithResend(
          buildResetPasswordEmail({ to: targetUser.email, name: targetUser.name, url }),
          options.bindings
        )
      },
      onPasswordReset: async ({ user: targetUser }) => {
        await db.batch([
          db
            .update(user)
            .set({ mustChangePassword: false, updatedAt: new Date() })
            .where(eq(user.id, targetUser.id)),
          db.insert(auditLogs).values({
            eventCategory: 'auth',
            action: 'password_reset_completed',
            entityType: 'user',
            entityId: targetUser.id,
            actorId: targetUser.id,
            actorRole: 'user',
            executionStatus: 'success'
          })
        ])
      }
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: false,
      autoSignInAfterVerification: false,
      expiresIn: EMAIL_VERIFICATION_EXPIRES_IN_SECONDS,
      sendVerificationEmail: async ({ user: targetUser, url }) => {
        await sendEmailWithResend(
          buildVerificationEmail({ to: targetUser.email, name: targetUser.name, url }),
          options.bindings
        )
      }
    },
    plugins: [
      emailOTP({
        disableSignUp: true,
        storeOTP: 'hashed',
        expiresIn: EMAIL_OTP_EXPIRES_IN_SECONDS,
        allowedAttempts: EMAIL_OTP_MAX_ATTEMPTS,
        overrideDefaultEmailVerification: false,
        sendVerificationOTP: async ({ email, otp, type }) =>
          handleSendVerificationOtp({ db, bindings: options.bindings, email, otp, type })
      })
    ],
    databaseHooks: buildAuthDatabaseHooks(db)
  })
}

export type AppBetterAuth = ReturnType<typeof createBetterAuth>
