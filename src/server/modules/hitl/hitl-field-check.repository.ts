import 'server-only'
import { and, desc, eq, ne } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import { products, stockCountTasks } from '@/server/db/schema'

export async function listStockCountTaskRows(db: AppDatabase, workspaceId: string) {
  return db
    .select({
      id: stockCountTasks.id,
      productId: stockCountTasks.productId,
      productName: products.name,
      unit: products.unit,
      expectedQty: stockCountTasks.expectedQty,
      countedQty: stockCountTasks.countedQty,
      status: stockCountTasks.status,
      reason: stockCountTasks.reason,
      proposalId: stockCountTasks.proposalId,
      submittedAt: stockCountTasks.submittedAt,
      createdAt: stockCountTasks.createdAt
    })
    .from(stockCountTasks)
    .innerJoin(products, eq(products.id, stockCountTasks.productId))
    .where(eq(stockCountTasks.workspaceId, workspaceId))
    .orderBy(desc(stockCountTasks.createdAt))
    .limit(50)
}

export function buildPendingTaskGuard(db: AppDatabase, taskId: string) {
  return db.insert(stockCountTasks).select(
    db
      .select()
      .from(stockCountTasks)
      .where(and(eq(stockCountTasks.id, taskId), ne(stockCountTasks.status, 'pending')))
  )
}
