import 'server-only'
import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { primaryIdColumn, timestampColumns } from '../columns'
import { user } from './user'

export const account = sqliteTable(
  'account',
  {
    ...primaryIdColumn(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: integer('access_token_expires_at', { mode: 'timestamp_ms' }),
    refreshTokenExpiresAt: integer('refresh_token_expires_at', { mode: 'timestamp_ms' }),
    scope: text('scope'),
    password: text('password'),
    ...timestampColumns()
  },
  (t) => [
    index('idx_account_user_id').on(t.userId),
    uniqueIndex('uq_account_provider_account').on(t.providerId, t.accountId)
  ]
)
