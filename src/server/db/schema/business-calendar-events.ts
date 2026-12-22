import 'server-only'
import { isNull } from 'drizzle-orm'
import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { CALENDAR_EVENT_CATEGORIES } from '@/shared/enums'
import { primaryIdColumn, softDeleteColumns, timestampColumns } from '../columns'
import { workspaces } from './workspaces'

export const businessCalendarEvents = sqliteTable(
  'business_calendar_events',
  {
    ...primaryIdColumn(),
    workspaceId: text('workspace_id').references(() => workspaces.id, { onDelete: 'cascade' }),
    eventDate: text('event_date').notNull(),
    title: text('title').notNull(),
    eventCategory: text('event_category', { enum: CALENDAR_EVENT_CATEGORIES }).notNull(),
    impactWeightBps: integer('impact_weight_bps').notNull().default(10000),
    isRecurringMonthly: integer('is_recurring_monthly', { mode: 'boolean' })
      .notNull()
      .default(false),
    notes: text('notes'),
    ...timestampColumns(),
    ...softDeleteColumns()
  },
  (t) => [
    index('idx_calendar_ws_date_active').on(t.workspaceId, t.eventDate).where(isNull(t.deletedAt))
  ]
)
