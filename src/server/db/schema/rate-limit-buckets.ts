import 'server-only'
import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

export const rateLimitBuckets = sqliteTable(
  'rate_limit_buckets',
  {
    bucketKey: text('bucket_key').primaryKey(),
    hits: integer('hits').notNull().default(1),
    resetAt: integer('reset_at').notNull()
  },
  (t) => [index('idx_rate_limit_buckets_reset_at').on(t.resetAt)]
)
