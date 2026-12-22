import 'server-only'
import { isNull } from 'drizzle-orm'
import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { MESSAGE_SIMULATION_CHANNELS, MESSAGE_SIMULATION_STATUSES } from '@/shared/enums'
import { primaryIdColumn, softDeleteColumns, timestampColumns } from '../columns'
import { aiActionProposals } from './ai-action-proposals'
import { customers } from './customers'
import { workspaces } from './workspaces'

export const customerMessageSimulations = sqliteTable(
  'customer_message_simulations',
  {
    ...primaryIdColumn(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    proposalId: text('proposal_id')
      .notNull()
      .references(() => aiActionProposals.id, { onDelete: 'cascade' }),
    customerId: text('customer_id').references(() => customers.id, { onDelete: 'set null' }),
    channel: text('channel', { enum: MESSAGE_SIMULATION_CHANNELS })
      .notNull()
      .default('whatsapp_simulation'),
    renderedMessage: text('rendered_message').notNull(),
    status: text('status', { enum: MESSAGE_SIMULATION_STATUSES }).notNull().default('draft'),
    simulatedAt: integer('simulated_at', { mode: 'timestamp_ms' }),
    ...timestampColumns(),
    ...softDeleteColumns()
  },
  (t) => [
    index('idx_cust_msg_sim_ws_status_created')
      .on(t.workspaceId, t.status, t.createdAt)
      .where(isNull(t.deletedAt)),
    index('idx_cust_msg_sim_proposal').on(t.proposalId)
  ]
)
