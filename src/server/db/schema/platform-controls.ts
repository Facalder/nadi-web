import 'server-only'
import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import {
  ANNOUNCEMENT_TONES,
  MAINTENANCE_MODES,
  SCHEDULED_MAINTENANCE_MODES
} from '@/shared/platform-schemas'
import { timestampColumns } from '../columns'
import { user } from './user'

export const platformSettings = sqliteTable('platform_settings', {
  id: text('id').primaryKey(),
  maintenanceMode: text('maintenance_mode', { enum: MAINTENANCE_MODES })
    .notNull()
    .default('normal'),
  maintenanceMessage: text('maintenance_message'),
  maintenanceEstimatedEndAt: integer('maintenance_estimated_end_at', { mode: 'timestamp_ms' }),
  maintenanceScheduledStartAt: integer('maintenance_scheduled_start_at', { mode: 'timestamp_ms' }),
  maintenanceScheduledMode: text('maintenance_scheduled_mode', {
    enum: SCHEDULED_MAINTENANCE_MODES
  }),
  announcementEnabled: integer('announcement_enabled', { mode: 'boolean' })
    .notNull()
    .default(false),
  announcementMessage: text('announcement_message'),
  announcementTone: text('announcement_tone', { enum: ANNOUNCEMENT_TONES })
    .notNull()
    .default('info'),
  announcementExpiresAt: integer('announcement_expires_at', { mode: 'timestamp_ms' }),
  registrationEnabled: integer('registration_enabled', { mode: 'boolean' }).notNull().default(true),
  aiGlobalPaused: integer('ai_global_paused', { mode: 'boolean' }).notNull().default(false),
  aiGlobalPauseReason: text('ai_global_pause_reason'),
  supportWhatsapp: text('support_whatsapp'),
  supportEmail: text('support_email'),
  updatedBy: text('updated_by').references(() => user.id, { onDelete: 'set null' }),
  ...timestampColumns()
})
