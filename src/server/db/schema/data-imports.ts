import 'server-only'
import { isNull } from 'drizzle-orm'
import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { IMPORT_STATUSES, IMPORT_TYPES } from '@/shared/enums'
import { primaryIdColumn, softDeleteColumns, timestampColumns } from '../columns'
import { user } from './user'
import { workspaces } from './workspaces'

export const dataImports = sqliteTable(
  'data_imports',
  {
    ...primaryIdColumn(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    uploadedBy: text('uploaded_by').references(() => user.id, { onDelete: 'set null' }),
    importType: text('import_type', { enum: IMPORT_TYPES }).notNull(),
    originalFilename: text('original_filename').notNull(),
    r2ObjectKey: text('r2_object_key').notNull(),
    fileSha256: text('file_sha256').notNull(),
    mimeType: text('mime_type').notNull(),
    fileSizeBytes: integer('file_size_bytes').notNull(),
    isSynthetic: integer('is_synthetic', { mode: 'boolean' }).notNull().default(false),
    status: text('status', { enum: IMPORT_STATUSES }).notNull().default('uploaded'),
    totalRows: integer('total_rows').notNull().default(0),
    importedRows: integer('imported_rows').notNull().default(0),
    failedRows: integer('failed_rows').notNull().default(0),
    errorSummaryJson: text('error_summary_json'),
    ...timestampColumns(),
    ...softDeleteColumns()
  },
  (t) => [
    uniqueIndex('uq_data_imports_r2_key_active').on(t.r2ObjectKey).where(isNull(t.deletedAt)),
    index('idx_data_imports_ws_status_created')
      .on(t.workspaceId, t.status, t.createdAt)
      .where(isNull(t.deletedAt))
  ]
)
