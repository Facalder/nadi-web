import 'server-only'
import { isNull } from 'drizzle-orm'
import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import {
  AI_INSIGHT_SEVERITIES,
  AI_INSIGHT_TYPES,
  AI_REPORT_PERIODS,
  BUSINESS_HEALTH_STATUSES
} from '@/shared/enums'
import { primaryIdColumn, softDeleteColumns, timestampColumns } from '../columns'
import { aiAgentRuns } from './ai-agent-runs'
import { products } from './products'
import { user } from './user'
import { workspaces } from './workspaces'

export const aiInsights = sqliteTable(
  'ai_insights',
  {
    ...primaryIdColumn(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    runId: text('run_id')
      .notNull()
      .references(() => aiAgentRuns.id, { onDelete: 'cascade' }),
    reportPeriod: text('report_period', { enum: AI_REPORT_PERIODS }).notNull(),
    insightType: text('insight_type', { enum: AI_INSIGHT_TYPES }).notNull(),
    healthStatus: text('health_status', { enum: BUSINESS_HEALTH_STATUSES })
      .notNull()
      .default('healthy'),
    severity: text('severity', { enum: AI_INSIGHT_SEVERITIES }).notNull().default('info'),
    title: text('title').notNull(),
    summaryText: text('summary_text').notNull(),
    metricsJson: text('metrics_json').notNull(),
    productId: text('product_id').references(() => products.id, { onDelete: 'set null' }),
    validUntil: integer('valid_until', { mode: 'timestamp_ms' }),
    acknowledgedAt: integer('acknowledged_at', { mode: 'timestamp_ms' }),
    acknowledgedBy: text('acknowledged_by').references(() => user.id, { onDelete: 'set null' }),
    ...timestampColumns(),
    ...softDeleteColumns()
  },
  (t) => [
    index('idx_ai_insights_ws_period_created')
      .on(t.workspaceId, t.reportPeriod, t.createdAt)
      .where(isNull(t.deletedAt)),
    index('idx_ai_insights_ws_type_created')
      .on(t.workspaceId, t.insightType, t.createdAt)
      .where(isNull(t.deletedAt))
  ]
)
