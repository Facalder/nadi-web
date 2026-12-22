import 'server-only'
import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { FORECAST_HORIZON_TYPES, FORECAST_METHODS } from '@/shared/enums'
import { nowMsDefault, primaryIdColumn } from '../columns'
import { products } from './products'
import { workspaces } from './workspaces'

export const demandForecasts = sqliteTable(
  'demand_forecasts',
  {
    ...primaryIdColumn(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    forecastBatchId: text('forecast_batch_id').notNull(),
    productId: text('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    targetDate: text('target_date').notNull(),
    horizonType: text('horizon_type', { enum: FORECAST_HORIZON_TYPES }).notNull().default('daily'),
    predictedUnits: integer('predicted_units').notNull(),
    lowerBoundUnits: integer('lower_bound_units').notNull(),
    upperBoundUnits: integer('upper_bound_units').notNull(),
    stockoutRiskScore: integer('stockout_risk_score').notNull().default(0),
    overstockRiskScore: integer('overstock_risk_score').notNull().default(0),
    calendarFactorsJson: text('calendar_factors_json').notNull(),
    method: text('method', { enum: FORECAST_METHODS }).notNull().default('weighted_calendar_ts'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull().default(nowMsDefault)
  },
  (t) => [
    index('idx_demand_forecasts_ws_target_risk').on(
      t.workspaceId,
      t.targetDate,
      t.stockoutRiskScore
    ),
    index('idx_demand_forecasts_ws_product_target').on(t.workspaceId, t.productId, t.targetDate)
  ]
)
