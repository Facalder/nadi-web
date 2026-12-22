import 'server-only'
import { and, eq } from 'drizzle-orm'
import { ValidationError } from '@/server/api/errors'
import type { AppDatabase } from '@/server/db/client'
import { account, auditLogs, user } from '@/server/db/schema'
import { hashPassword } from './password'

export type SeedSuperAdminInput = {
  db: AppDatabase
  email: string
  name: string
  password: string
}

export type SeedSuperAdminResult = {
  userId: string
  email: string
  created: boolean
}

export async function ensureSuperAdmin(input: SeedSuperAdminInput): Promise<SeedSuperAdminResult> {
  const email = input.email.trim().toLowerCase()
  const name = input.name.trim()
  if (!email || !name || input.password.length < 12) {
    throw new ValidationError('Email, nama, dan password minimal 12 karakter wajib diisi')
  }

  const now = new Date()
  const passwordHash = await hashPassword(input.password)
  const existingUsers = await input.db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.email, email))
    .limit(1)
  const existingUser = existingUsers[0]
  const userId = existingUser?.id ?? crypto.randomUUID()

  const userMutation = existingUser
    ? input.db
        .update(user)
        .set({
          name,
          role: 'super_admin',
          emailVerified: true,
          mustChangePassword: false,
          banned: false,
          banReason: null,
          banExpires: null,
          deletedAt: null,
          deletedBy: null,
          updatedAt: now
        })
        .where(eq(user.id, userId))
    : input.db.insert(user).values({
        id: userId,
        name,
        email,
        emailVerified: true,
        role: 'super_admin',
        mustChangePassword: false,
        provisionedBy: null,
        banned: false,
        createdAt: now,
        updatedAt: now
      })

  const existingAccounts = existingUser
    ? await input.db
        .select({ id: account.id })
        .from(account)
        .where(and(eq(account.userId, userId), eq(account.providerId, 'credential')))
        .limit(1)
    : []

  const accountMutation = existingAccounts[0]
    ? input.db
        .update(account)
        .set({ password: passwordHash, accountId: userId, updatedAt: now })
        .where(eq(account.id, existingAccounts[0].id))
    : input.db.insert(account).values({
        id: crypto.randomUUID(),
        accountId: userId,
        providerId: 'credential',
        userId,
        password: passwordHash,
        createdAt: now,
        updatedAt: now
      })

  await input.db.batch([
    userMutation,
    accountMutation,
    input.db.insert(auditLogs).values({
      eventCategory: 'platform',
      action: 'super_admin_seeded',
      entityType: 'user',
      entityId: userId,
      actorId: userId,
      actorRole: 'super_admin',
      executionStatus: 'success',
      occurredAt: now
    })
  ])

  return { userId, email, created: !existingUser }
}
