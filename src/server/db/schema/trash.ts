import 'server-only'
import { isNull } from 'drizzle-orm'
import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { nowMsDefault, primaryIdColumn } from '../columns'
import { user } from './user'
import { workspaces } from './workspaces'

export const trash = sqliteTable(
  'trash',
  {
    ...primaryIdColumn(),
    workspaceId: text('workspace_id').references(() => workspaces.id, { onDelete: 'set null' }),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id').notNull(),
    displayName: text('display_name').notNull(),
    snapshotJson: text('snapshot_json').notNull(),
    deletedBy: text('deleted_by').references(() => user.id, { onDelete: 'set null' }),
    deletedAt: integer('deleted_at', { mode: 'timestamp_ms' }).notNull().default(nowMsDefault),
    purgeAfter: integer('purge_after', { mode: 'timestamp_ms' }).notNull(),
    restoredAt: integer('restored_at', { mode: 'timestamp_ms' }),
    restoredBy: text('restored_by').references(() => user.id, { onDelete: 'set null' })
  },
  (t) => [
    index('idx_trash_ws_deleted').on(t.workspaceId, t.deletedAt),
    index('idx_trash_purge_pending').on(t.purgeAfter).where(isNull(t.restoredAt)),
    index('idx_trash_entity_lookup').on(t.entityType, t.entityId)
  ]
)
