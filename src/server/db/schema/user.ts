import 'server-only'
import { isNull, sql } from 'drizzle-orm'
import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { USER_ROLES } from '@/shared/enums'
import { primaryIdColumn, softDeleteColumns, timestampColumns } from '../columns'

export const user = sqliteTable(
  'user',
  {
    ...primaryIdColumn(),
    name: text('name').notNull(),
    email: text('email').notNull().unique(),
    emailVerified: integer('email_verified', { mode: 'boolean' }).notNull().default(false),
    image: text('image'),
    role: text('role', { enum: USER_ROLES }).notNull().default('owner'),
    mustChangePassword: integer('must_change_password', { mode: 'boolean' })
      .notNull()
      .default(false),
    provisionedBy: text('provisioned_by'),
    banned: integer('banned', { mode: 'boolean' }).notNull().default(false),
    banReason: text('ban_reason'),
    banExpires: integer('ban_expires', { mode: 'timestamp_ms' }),
    ...timestampColumns(),
    ...softDeleteColumns()
  },
  (t) => [
    index('idx_user_role_active').on(t.role).where(isNull(t.deletedAt)),
    index('idx_user_provisioned_by_active')
      .on(t.provisionedBy)
      .where(sql`${t.deletedAt} IS NULL AND ${t.provisionedBy} IS NOT NULL`)
  ]
)
