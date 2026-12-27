import 'server-only'
import { relations } from 'drizzle-orm'
import {
  account,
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
  productIngredients,
  products,
  promoItems,
  promos,
  purchaseOrderItems,
  purchaseOrders,
  session,
  stockMovements,
  productCategories,
  suppliers,
  trash,
  user,
  workspaceAiPolicies,
  workspaceMembers,
  workspaceRoles,
  workspaces
} from './schema'

export const userRelations = relations(user, ({ many }) => ({
  sessions: many(session),
  accounts: many(account),
  ownedWorkspaces: many(workspaces),
  memberships: many(workspaceMembers, { relationName: 'memberUser' }),
  addedMembers: many(workspaceMembers, { relationName: 'memberAddedBy' }),
  createdRoles: many(workspaceRoles, { relationName: 'roleCreatedBy' }),
  updatedRoles: many(workspaceRoles, { relationName: 'roleUpdatedBy' }),
  openedShifts: many(posShifts, { relationName: 'shiftOpenedBy' }),
  closedShifts: many(posShifts, { relationName: 'shiftClosedBy' }),
  cashierTransactions: many(posTransactions, { relationName: 'txCashier' }),
  voidedTransactions: many(posTransactions, { relationName: 'txVoidedBy' }),
  cashflowEntries: many(cashflowEntries),
  stockMovements: many(stockMovements),
  dataImports: many(dataImports),
  approvedPurchaseOrders: many(purchaseOrders),
  triggeredAgentRuns: many(aiAgentRuns),
  acknowledgedInsights: many(aiInsights),
  decidedProposals: many(aiActionProposals),
  auditLogs: many(auditLogs),
  deletedTrashItems: many(trash, { relationName: 'trashDeletedBy' }),
  restoredTrashItems: many(trash, { relationName: 'trashRestoredBy' }),
  killSwitchPolicies: many(workspaceAiPolicies, { relationName: 'policyKillSwitchUser' }),
  updatedPolicies: many(workspaceAiPolicies, { relationName: 'policyUpdatedUser' })
}))

export const sessionRelations = relations(session, ({ one }) => ({
  user: one(user, { fields: [session.userId], references: [user.id] }),
  activeWorkspace: one(workspaces, {
    fields: [session.activeWorkspaceId],
    references: [workspaces.id]
  })
}))

export const accountRelations = relations(account, ({ one }) => ({
  user: one(user, { fields: [account.userId], references: [user.id] })
}))

export const workspacesRelations = relations(workspaces, ({ one, many }) => ({
  owner: one(user, { fields: [workspaces.ownerId], references: [user.id] }),
  roles: many(workspaceRoles),
  members: many(workspaceMembers),
  products: many(products),
  productCategories: many(productCategories),
  customers: many(customers),
  promos: many(promos),
  suppliers: many(suppliers),
  purchaseOrders: many(purchaseOrders),
  shifts: many(posShifts),
  transactions: many(posTransactions),
  cashflowEntries: many(cashflowEntries),
  stockMovements: many(stockMovements),
  dataImports: many(dataImports),
  calendarEvents: many(businessCalendarEvents),
  dailySalesRollups: many(dailySalesRollups),
  demandForecasts: many(demandForecasts),
  agentRuns: many(aiAgentRuns),
  insights: many(aiInsights),
  actionProposals: many(aiActionProposals),
  messageSimulations: many(customerMessageSimulations),
  aiPolicy: one(workspaceAiPolicies, {
    fields: [workspaces.id],
    references: [workspaceAiPolicies.workspaceId]
  }),
  auditLogs: many(auditLogs),
  trashItems: many(trash)
}))

export const workspaceRolesRelations = relations(workspaceRoles, ({ one, many }) => ({
  workspace: one(workspaces, {
    fields: [workspaceRoles.workspaceId],
    references: [workspaces.id]
  }),
  creator: one(user, {
    fields: [workspaceRoles.createdBy],
    references: [user.id],
    relationName: 'roleCreatedBy'
  }),
  updater: one(user, {
    fields: [workspaceRoles.updatedBy],
    references: [user.id],
    relationName: 'roleUpdatedBy'
  }),
  members: many(workspaceMembers)
}))

export const workspaceMembersRelations = relations(workspaceMembers, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [workspaceMembers.workspaceId],
    references: [workspaces.id]
  }),
  user: one(user, {
    fields: [workspaceMembers.userId],
    references: [user.id],
    relationName: 'memberUser'
  }),
  addedByUser: one(user, {
    fields: [workspaceMembers.addedBy],
    references: [user.id],
    relationName: 'memberAddedBy'
  }),
  role: one(workspaceRoles, {
    fields: [workspaceMembers.roleId],
    references: [workspaceRoles.id]
  })
}))

export const productsRelations = relations(products, ({ one, many }) => ({
  workspace: one(workspaces, { fields: [products.workspaceId], references: [workspaces.id] }),
  recipeIngredients: many(productIngredients, { relationName: 'recipeParentProduct' }),
  usedInProducts: many(productIngredients, { relationName: 'recipeIngredient' }),
  promoItems: many(promoItems),
  purchaseOrderItems: many(purchaseOrderItems),
  transactionItems: many(posTransactionItems),
  stockMovements: many(stockMovements),
  dailySalesRollups: many(dailySalesRollups),
  demandForecasts: many(demandForecasts),
  insights: many(aiInsights)
}))

export const productIngredientsRelations = relations(productIngredients, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [productIngredients.workspaceId],
    references: [workspaces.id]
  }),
  product: one(products, {
    fields: [productIngredients.productId],
    references: [products.id],
    relationName: 'recipeParentProduct'
  }),
  ingredient: one(products, {
    fields: [productIngredients.ingredientId],
    references: [products.id],
    relationName: 'recipeIngredient'
  })
}))

export const customersRelations = relations(customers, ({ one, many }) => ({
  workspace: one(workspaces, { fields: [customers.workspaceId], references: [workspaces.id] }),
  transactions: many(posTransactions),
  messageSimulations: many(customerMessageSimulations)
}))

export const promosRelations = relations(promos, ({ one, many }) => ({
  workspace: one(workspaces, { fields: [promos.workspaceId], references: [workspaces.id] }),
  sourceProposal: one(aiActionProposals, {
    fields: [promos.sourceProposalId],
    references: [aiActionProposals.id]
  }),
  items: many(promoItems),
  transactions: many(posTransactions)
}))

export const promoItemsRelations = relations(promoItems, ({ one }) => ({
  workspace: one(workspaces, { fields: [promoItems.workspaceId], references: [workspaces.id] }),
  promo: one(promos, { fields: [promoItems.promoId], references: [promos.id] }),
  product: one(products, { fields: [promoItems.productId], references: [products.id] })
}))

export const productCategoriesRelations = relations(productCategories, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [productCategories.workspaceId],
    references: [workspaces.id]
  })
}))

export const suppliersRelations = relations(suppliers, ({ one, many }) => ({
  workspace: one(workspaces, { fields: [suppliers.workspaceId], references: [workspaces.id] }),
  purchaseOrders: many(purchaseOrders)
}))

export const purchaseOrdersRelations = relations(purchaseOrders, ({ one, many }) => ({
  workspace: one(workspaces, {
    fields: [purchaseOrders.workspaceId],
    references: [workspaces.id]
  }),
  supplier: one(suppliers, { fields: [purchaseOrders.supplierId], references: [suppliers.id] }),
  sourceProposal: one(aiActionProposals, {
    fields: [purchaseOrders.sourceProposalId],
    references: [aiActionProposals.id]
  }),
  approver: one(user, { fields: [purchaseOrders.approvedBy], references: [user.id] }),
  items: many(purchaseOrderItems)
}))

export const purchaseOrderItemsRelations = relations(purchaseOrderItems, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [purchaseOrderItems.workspaceId],
    references: [workspaces.id]
  }),
  purchaseOrder: one(purchaseOrders, {
    fields: [purchaseOrderItems.purchaseOrderId],
    references: [purchaseOrders.id]
  }),
  product: one(products, { fields: [purchaseOrderItems.productId], references: [products.id] })
}))
