import 'server-only'
import { drizzleAdapter } from '@better-auth/drizzle-adapter'
import { betterAuth } from 'better-auth/minimal'
import { emailOTP } from 'better-auth/plugins'
import { eq } from 'drizzle-orm'
import { requireDb } from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import { dbSchema } from '@/server/db/client'
import { auditLogs, user } from '@/server/db/schema'
import { getServerEnv, resolveAllowedOrigins, type ServerEnv } from '@/server/env'
import { formatDurationLabelId, getPublicEnv } from '@/shared/env'
import { APP_CONSTANTS } from '@/shared/constants'
import {
  buildAuthDatabaseHooks,
  buildUserAdditionalFields,
  handleSendVerificationOtp,
  isUserBanned,
  sendPasswordChangedNotice
} from './better-auth-hooks'
import { sendEmailWithResend } from '@/server/mail/resend'
import { buildResetPasswordEmail } from '@/server/mail/templates'
import { hashPassword, verifyPassword } from './password'

const DEV_FALLBACK_SECRET = 'nadi-dev-better-auth-secret-minimum-32-chars'

function buildEmailAndPasswordConfig(
  db: ReturnType<typeof requireDb>,
  bindings: RuntimeBindings,
  appUrl: string,
  env: ServerEnv
) {
  return {
    enabled: true,
    requireEmailVerification: false,
    autoSignIn: false,
    minPasswordLength: APP_CONSTANTS.MIN_PASSWORD_LENGTH,
    maxPasswordLength: APP_CONSTANTS.MAX_PASSWORD_LENGTH,
    resetPasswordTokenExpiresIn: env.AUTH_PASSWORD_RESET_EXPIRES_IN_SECONDS,
    revokeSessionsOnPasswordReset: true,
    password: { hash: hashPassword, verify: verifyPassword },
    sendResetPassword: async ({
      user: targetUser,
      url
    }: {
      user: {
        email: string
        name: string
        deletedAt?: Date | null
        banned?: boolean | null
        banExpires?: Date | string | null
      }
      url: string
    }) => {
      if (
        targetUser.deletedAt ||
        isUserBanned(targetUser) ||
        targetUser.email.endsWith(APP_CONSTANTS.SYNTHETIC_LOGIN_DOMAIN)
      ) {
        return
      }
      await sendEmailWithResend(
        await buildResetPasswordEmail({
          to: targetUser.email,
          name: targetUser.name,
          url,
          appUrl,
          expiresInLabel: formatDurationLabelId(env.AUTH_PASSWORD_RESET_EXPIRES_IN_SECONDS)
        }),
        bindings
      )
    },
    onPasswordReset: async ({
      user: targetUser
    }: {
      user: { id: string; email: string; name: string }
    }) => {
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
      await sendPasswordChangedNotice({
        email: targetUser.email,
        name: targetUser.name,
        source: 'reset_link',
        bindings
      })
    }
  }
}

export function createBetterAuth(options: { bindings: RuntimeBindings }) {
  const db = requireDb(options.bindings)
  const env = getServerEnv(options.bindings)
  const publicEnv = getPublicEnv()
  const baseURL = env.BETTER_AUTH_URL.trim() || publicEnv.NEXT_PUBLIC_APP_URL
  const trustedOrigins = Array.from(resolveAllowedOrigins(env, publicEnv.NEXT_PUBLIC_APP_URL))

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
        ipAddressHeaders: env.TRUST_PROXY_HEADERS
          ? ['cf-connecting-ip', 'x-forwarded-for']
          : ['cf-connecting-ip']
      },
      useSecureCookies: env.NODE_ENV === 'production'
    },
    disabledPaths: [
      '/list-sessions',
      '/revoke-session',
      '/revoke-sessions',
      '/revoke-other-sessions',
      '/forget-password',
      '/send-verification-email',
      '/email-otp/forget-password',
      '/email-otp/reset-password'
    ],
    session: {
      expiresIn: env.AUTH_SESSION_EXPIRES_IN_SECONDS,
      updateAge: env.AUTH_SESSION_UPDATE_AGE_SECONDS,
      additionalFields: {
        activeWorkspaceId: { type: 'string', required: false, input: false },
        lastActiveAt: { type: 'date', required: false, input: false }
      }
    },
    user: {
      additionalFields: buildUserAdditionalFields()
    },
    emailAndPassword: buildEmailAndPasswordConfig(
      db,
      options.bindings,
      publicEnv.NEXT_PUBLIC_APP_URL,
      env
    ),
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: false,
      autoSignInAfterVerification: true,
      expiresIn: env.AUTH_EMAIL_VERIFICATION_EXPIRES_IN_SECONDS
    },
    plugins: [
      emailOTP({
        disableSignUp: true,
        storeOTP: 'hashed',
        expiresIn: env.AUTH_OTP_EXPIRES_IN_SECONDS,
        allowedAttempts: env.AUTH_OTP_MAX_ATTEMPTS,
        overrideDefaultEmailVerification: true,
        sendVerificationOTP: async ({ email, otp, type }) =>
          handleSendVerificationOtp({ db, bindings: options.bindings, email, otp, type })
      })
    ],
    databaseHooks: buildAuthDatabaseHooks(db, options.bindings)
  })
}

export type AppBetterAuth = ReturnType<typeof createBetterAuth>
