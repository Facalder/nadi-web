import 'server-only'
import { relations } from 'drizzle-orm'
import {
  aiActionProposals,
  aiAgentRuns,
  aiInsights,
  auditLogs,
  businessCalendarEvents,
  cashflowEntries,
  customerMessageSimulations,
  customers,
  dailySalesRollups,
  dataImports,
  demandForecasts,
  posShifts,
  posTransactionItems,
  posTransactions,
  products,
  promos,
  purchaseOrders,
  stockMovements,
  trash,
  user,
  workspaceAiPolicies,
  workspaces
} from './schema'

export const posShiftsRelations = relations(posShifts, ({ one, many }) => ({
  workspace: one(workspaces, { fields: [posShifts.workspaceId], references: [workspaces.id] }),
  opener: one(user, {
    fields: [posShifts.openedBy],
    references: [user.id],
    relationName: 'shiftOpenedBy'
  }),
  closer: one(user, {
    fields: [posShifts.closedBy],
    references: [user.id],
    relationName: 'shiftClosedBy'
  }),
  transactions: many(posTransactions)
}))

export const posTransactionsRelations = relations(posTransactions, ({ one, many }) => ({
  workspace: one(workspaces, {
    fields: [posTransactions.workspaceId],
    references: [workspaces.id]
  }),
  shift: one(posShifts, { fields: [posTransactions.shiftId], references: [posShifts.id] }),
  cashier: one(user, {
    fields: [posTransactions.cashierId],
    references: [user.id],
    relationName: 'txCashier'
  }),
  voider: one(user, {
    fields: [posTransactions.voidedBy],
    references: [user.id],
    relationName: 'txVoidedBy'
  }),
  customer: one(customers, {
    fields: [posTransactions.customerId],
    references: [customers.id]
  }),
  appliedPromo: one(promos, {
    fields: [posTransactions.appliedPromoId],
    references: [promos.id]
  }),
  importBatch: one(dataImports, {
    fields: [posTransactions.importBatchId],
    references: [dataImports.id]
  }),
  items: many(posTransactionItems)
}))

export const posTransactionItemsRelations = relations(posTransactionItems, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [posTransactionItems.workspaceId],
    references: [workspaces.id]
  }),
  transaction: one(posTransactions, {
    fields: [posTransactionItems.transactionId],
    references: [posTransactions.id]
  }),
  product: one(products, { fields: [posTransactionItems.productId], references: [products.id] })
}))

export const cashflowEntriesRelations = relations(cashflowEntries, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [cashflowEntries.workspaceId],
    references: [workspaces.id]
  }),
  importBatch: one(dataImports, {
    fields: [cashflowEntries.importBatchId],
    references: [dataImports.id]
  }),
  sourceProposal: one(aiActionProposals, {
    fields: [cashflowEntries.sourceProposalId],
    references: [aiActionProposals.id]
  }),
  creator: one(user, { fields: [cashflowEntries.createdBy], references: [user.id] })
}))

export const stockMovementsRelations = relations(stockMovements, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [stockMovements.workspaceId],
    references: [workspaces.id]
  }),
  product: one(products, { fields: [stockMovements.productId], references: [products.id] }),
  actor: one(user, { fields: [stockMovements.actorId], references: [user.id] })
}))

export const dataImportsRelations = relations(dataImports, ({ one, many }) => ({
  workspace: one(workspaces, { fields: [dataImports.workspaceId], references: [workspaces.id] }),
  uploader: one(user, { fields: [dataImports.uploadedBy], references: [user.id] }),
  transactions: many(posTransactions),
  cashflowEntries: many(cashflowEntries)
}))

export const businessCalendarEventsRelations = relations(businessCalendarEvents, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [businessCalendarEvents.workspaceId],
    references: [workspaces.id]
  })
}))

export const dailySalesRollupsRelations = relations(dailySalesRollups, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [dailySalesRollups.workspaceId],
    references: [workspaces.id]
  }),
  product: one(products, { fields: [dailySalesRollups.productId], references: [products.id] })
}))

export const demandForecastsRelations = relations(demandForecasts, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [demandForecasts.workspaceId],
    references: [workspaces.id]
  }),
  product: one(products, { fields: [demandForecasts.productId], references: [products.id] })
}))

export const aiAgentRunsRelations = relations(aiAgentRuns, ({ one, many }) => ({
  workspace: one(workspaces, { fields: [aiAgentRuns.workspaceId], references: [workspaces.id] }),
  triggeredByUser: one(user, { fields: [aiAgentRuns.triggeredBy], references: [user.id] }),
  insights: many(aiInsights),
  proposals: many(aiActionProposals)
}))

export const aiInsightsRelations = relations(aiInsights, ({ one }) => ({
  workspace: one(workspaces, { fields: [aiInsights.workspaceId], references: [workspaces.id] }),
  run: one(aiAgentRuns, { fields: [aiInsights.runId], references: [aiAgentRuns.id] }),
  product: one(products, { fields: [aiInsights.productId], references: [products.id] }),
  acknowledger: one(user, { fields: [aiInsights.acknowledgedBy], references: [user.id] })
}))

export const aiActionProposalsRelations = relations(aiActionProposals, ({ one, many }) => ({
  workspace: one(workspaces, {
    fields: [aiActionProposals.workspaceId],
    references: [workspaces.id]
  }),
  run: one(aiAgentRuns, { fields: [aiActionProposals.runId], references: [aiAgentRuns.id] }),
  decider: one(user, { fields: [aiActionProposals.decidedBy], references: [user.id] }),
  messageSimulations: many(customerMessageSimulations),
  generatedPromos: many(promos),
  generatedPurchaseOrders: many(purchaseOrders),
  categorizedCashflows: many(cashflowEntries)
}))

export const customerMessageSimulationsRelations = relations(
  customerMessageSimulations,
  ({ one }) => ({
    workspace: one(workspaces, {
      fields: [customerMessageSimulations.workspaceId],
      references: [workspaces.id]
    }),
    proposal: one(aiActionProposals, {
      fields: [customerMessageSimulations.proposalId],
      references: [aiActionProposals.id]
    }),
    customer: one(customers, {
      fields: [customerMessageSimulations.customerId],
      references: [customers.id]
    })
  })
)

export const workspaceAiPoliciesRelations = relations(workspaceAiPolicies, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [workspaceAiPolicies.workspaceId],
    references: [workspaces.id]
  }),
  killSwitchUser: one(user, {
    fields: [workspaceAiPolicies.killSwitchTriggeredBy],
    references: [user.id],
    relationName: 'policyKillSwitchUser'
  }),
  updater: one(user, {
    fields: [workspaceAiPolicies.updatedBy],
    references: [user.id],
    relationName: 'policyUpdatedUser'
  })
}))

export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
  workspace: one(workspaces, { fields: [auditLogs.workspaceId], references: [workspaces.id] }),
  actor: one(user, { fields: [auditLogs.actorId], references: [user.id] })
}))

export const trashRelations = relations(trash, ({ one }) => ({
  workspace: one(workspaces, { fields: [trash.workspaceId], references: [workspaces.id] }),
  deleter: one(user, {
    fields: [trash.deletedBy],
    references: [user.id],
    relationName: 'trashDeletedBy'
  }),
  restorer: one(user, {
    fields: [trash.restoredBy],
    references: [user.id],
    relationName: 'trashRestoredBy'
  })
}))
