import 'server-only'
import { and, desc, eq, isNull, or, sql, type SQL } from 'drizzle-orm'
import type { SQLiteColumn } from 'drizzle-orm/sqlite-core'
import type { AppDatabase } from '@/server/db/client'
import {
  cashflowEntries,
  customers,
  posTransactions,
  products,
  promos,
  suppliers,
  user,
  workspaceMembers
} from '@/server/db/schema'
import type {
  GlobalSearchDomain,
  WorkspaceSearchBatchInput,
  WorkspaceSearchBatchResult
} from './search.types'

type ColumnOrSql = SQLiteColumn | SQL

function buildTokenFilter(
  columns: readonly ColumnOrSql[],
  patterns: readonly string[]
): SQL | undefined {
  const tokenConds: SQL[] = []
  for (const pattern of patterns) {
    const perCol = columns.map((col) => sql`${col} LIKE ${pattern} ESCAPE '\\'`)
    const combined = or(...perCol)
    if (combined) tokenConds.push(combined)
  }
  return tokenConds.length > 0 ? and(...tokenConds) : undefined
}

function buildPrimaryDomainQuery(
  db: AppDatabase,
  domain: 'products' | 'customers' | 'transactions',
  input: WorkspaceSearchBatchInput
) {
  const { workspaceId, patterns, phoneLikePattern, candidateLimit } = input
  if (domain === 'products') {
    const filter = buildTokenFilter([products.name, products.sku, products.category], patterns)
    return db
      .select({
        id: products.id,
        name: products.name,
        sku: products.sku,
        category: products.category,
        sellPriceIdr: products.sellPriceIdr,
        stockQty: products.stockQty,
        minStockThreshold: products.minStockThreshold,
        isActive: products.isActive
      })
      .from(products)
      .where(
        and(
          eq(products.workspaceId, workspaceId),
          isNull(products.deletedAt),
          isNull(products.archivedAt),
          filter
        )
      )
      .orderBy(desc(products.isActive), desc(products.updatedAt))
      .limit(candidateLimit)
  }
  if (domain === 'customers') {
    const tokenFilter = buildTokenFilter(
      [customers.fullName, customers.phone, customers.email, customers.maskCode],
      patterns
    )
    const phoneFilter = phoneLikePattern
      ? sql`${customers.phone} LIKE ${phoneLikePattern} ESCAPE '\\'`
      : undefined
    const filter =
      phoneFilter && tokenFilter ? or(tokenFilter, phoneFilter) : (tokenFilter ?? phoneFilter)
    return db
      .select({
        id: customers.id,
        fullName: customers.fullName,
        phone: customers.phone,
        maskCode: customers.maskCode,
        totalVisits: customers.totalOrdersCount
      })
      .from(customers)
      .where(
        and(
          eq(customers.workspaceId, workspaceId),
          isNull(customers.deletedAt),
          isNull(customers.archivedAt),
          filter
        )
      )
      .orderBy(desc(customers.totalOrdersCount), desc(customers.updatedAt))
      .limit(candidateLimit)
  }
  const filter = buildTokenFilter(
    [
      posTransactions.receiptNo,
      posTransactions.customerNameSnapshot,
      sql`CAST(${posTransactions.queueNumber} AS TEXT)`,
      posTransactions.notes
    ],
    patterns
  )
  return db
    .select({
      id: posTransactions.id,
      receiptNo: posTransactions.receiptNo,
      queueNumber: posTransactions.queueNumber,
      customerNameSnapshot: posTransactions.customerNameSnapshot,
      totalIdr: posTransactions.totalIdr,
      status: posTransactions.status
    })
    .from(posTransactions)
    .where(
      and(eq(posTransactions.workspaceId, workspaceId), isNull(posTransactions.deletedAt), filter)
    )
    .orderBy(desc(posTransactions.transactedAt))
    .limit(candidateLimit)
}

function buildSecondaryDomainQuery(
  db: AppDatabase,
  domain: Exclude<GlobalSearchDomain, 'products' | 'customers' | 'transactions'>,
  input: WorkspaceSearchBatchInput
) {
  const { workspaceId, patterns, phoneLikePattern, candidateLimit } = input
  if (domain === 'suppliers') {
    const tokenFilter = buildTokenFilter(
      [suppliers.name, suppliers.contactName, suppliers.phone],
      patterns
    )
    const phoneFilter = phoneLikePattern
      ? sql`${suppliers.phone} LIKE ${phoneLikePattern} ESCAPE '\\'`
      : undefined
    const filter =
      phoneFilter && tokenFilter ? or(tokenFilter, phoneFilter) : (tokenFilter ?? phoneFilter)
    return db
      .select({
        id: suppliers.id,
        name: suppliers.name,
        contactName: suppliers.contactName,
        phone: suppliers.phone
      })
      .from(suppliers)
      .where(
        and(
          eq(suppliers.workspaceId, workspaceId),
          isNull(suppliers.deletedAt),
          isNull(suppliers.archivedAt),
          filter
        )
      )
      .orderBy(desc(suppliers.updatedAt))
      .limit(candidateLimit)
  }
  if (domain === 'promos') {
    const filter = buildTokenFilter([promos.name, promos.code], patterns)
    return db
      .select({
        id: promos.id,
        code: promos.code,
        name: promos.name,
        promoType: promos.promoType,
        isActive: promos.isActive
      })
      .from(promos)
      .where(
        and(
          eq(promos.workspaceId, workspaceId),
          isNull(promos.deletedAt),
          isNull(promos.archivedAt),
          filter
        )
      )
      .orderBy(desc(promos.isActive), desc(promos.updatedAt))
      .limit(candidateLimit)
  }
  if (domain === 'members') {
    const filter = buildTokenFilter(
      [user.name, user.email, workspaceMembers.employeeCode, workspaceMembers.jobTitle],
      patterns
    )
    return db
      .select({
        id: workspaceMembers.id,
        name: user.name,
        email: user.email,
        employeeCode: workspaceMembers.employeeCode,
        jobTitle: workspaceMembers.jobTitle
      })
      .from(workspaceMembers)
      .innerJoin(user, eq(workspaceMembers.userId, user.id))
      .where(
        and(
          eq(workspaceMembers.workspaceId, workspaceId),
          isNull(workspaceMembers.deletedAt),
          filter
        )
      )
      .orderBy(desc(workspaceMembers.createdAt))
      .limit(candidateLimit)
  }
  const filter = buildTokenFilter([cashflowEntries.description, cashflowEntries.category], patterns)
  return db
    .select({
      id: cashflowEntries.id,
      entryType: cashflowEntries.entryType,
      category: cashflowEntries.category,
      description: cashflowEntries.description,
      amountIdr: cashflowEntries.amountIdr
    })
    .from(cashflowEntries)
    .where(
      and(eq(cashflowEntries.workspaceId, workspaceId), isNull(cashflowEntries.deletedAt), filter)
    )
    .orderBy(desc(cashflowEntries.occurredAt))
    .limit(candidateLimit)
}

export async function runWorkspaceSearchBatch(
  db: AppDatabase,
  input: WorkspaceSearchBatchInput
): Promise<WorkspaceSearchBatchResult> {
  const empty: WorkspaceSearchBatchResult = {
    products: [],
    customers: [],
    transactions: [],
    suppliers: [],
    promos: [],
    members: [],
    cashflow: []
  }
  if (input.domains.length === 0 || input.patterns.length === 0) {
    return empty
  }
  const queries = input.domains.map((domain) =>
    domain === 'products' || domain === 'customers' || domain === 'transactions'
      ? buildPrimaryDomainQuery(db, domain, input)
      : buildSecondaryDomainQuery(db, domain, input)
  )
  const [first, ...rest] = queries
  const batchResults = await db.batch([first, ...rest])
  const out = { ...empty }
  input.domains.forEach((domain, index) => {
    const rows = batchResults[index] ?? []
    if (domain === 'products') out.products = rows as WorkspaceSearchBatchResult['products']
    if (domain === 'customers') out.customers = rows as WorkspaceSearchBatchResult['customers']
    if (domain === 'transactions')
      out.transactions = rows as WorkspaceSearchBatchResult['transactions']
    if (domain === 'suppliers') out.suppliers = rows as WorkspaceSearchBatchResult['suppliers']
    if (domain === 'promos') out.promos = rows as WorkspaceSearchBatchResult['promos']
    if (domain === 'members') out.members = rows as WorkspaceSearchBatchResult['members']
    if (domain === 'cashflow') out.cashflow = rows as WorkspaceSearchBatchResult['cashflow']
  })
  return out
}
