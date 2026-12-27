import 'server-only'
import { and, eq, lt } from 'drizzle-orm'
import type { AppDatabase } from './client'
import { products } from './schema'

export function buildStockGuard(
  db: AppDatabase,
  workspaceId: string,
  productId: string,
  minimumQty: number
) {
  return db.insert(products).select(
    db
      .select()
      .from(products)
      .where(
        and(
          eq(products.id, productId),
          eq(products.workspaceId, workspaceId),
          lt(products.stockQty, minimumQty)
        )
      )
  )
}
