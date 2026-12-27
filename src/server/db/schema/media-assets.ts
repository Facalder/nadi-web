import 'server-only'
import { isNull } from 'drizzle-orm'
import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { primaryIdColumn, softDeleteColumns, timestampColumns } from '../columns'
import { user } from './user'
import { workspaces } from './workspaces'

export const mediaAssets = sqliteTable(
  'media_assets',
  {
    ...primaryIdColumn(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    r2Key: text('r2_key').notNull(),
    category: text('category').notNull(),
    originalName: text('original_name').notNull(),
    mimeType: text('mime_type').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    uploadedBy: text('uploaded_by').references(() => user.id, { onDelete: 'set null' }),
    ...timestampColumns(),
    ...softDeleteColumns()
  },
  (t) => [
    uniqueIndex('idx_media_assets_r2_active').on(t.r2Key).where(isNull(t.deletedAt)),
    index('idx_media_assets_ws_cat_created')
      .on(t.workspaceId, t.category, t.createdAt)
      .where(isNull(t.deletedAt)),
    index('idx_media_assets_ws_created').on(t.workspaceId, t.createdAt).where(isNull(t.deletedAt))
  ]
)
