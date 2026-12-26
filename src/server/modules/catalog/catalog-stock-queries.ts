import 'server-only'
import { and, desc, eq, isNull, lt, or } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import { productIngredients, products, stockMovements, user } from '@/server/db/schema'

export async function listStockMovementsCursor(
  db: AppDatabase,
  params: {
    workspaceId: string
    productId: string
    cursorCreatedAt?: Date
    cursorId?: string
    limit: number
  }
) {
  const cursorFilter =
    params.cursorCreatedAt && params.cursorId
      ? or(
          lt(stockMovements.createdAt, params.cursorCreatedAt),
          and(
            eq(stockMovements.createdAt, params.cursorCreatedAt),
            lt(stockMovements.id, params.cursorId)
          )
        )
      : undefined
  return db
    .select({
      id: stockMovements.id,
      movementType: stockMovements.movementType,
      qtyDelta: stockMovements.qtyDelta,
      qtyAfter: stockMovements.qtyAfter,
      note: stockMovements.note,
      actorName: user.name,
      createdAt: stockMovements.createdAt
    })
    .from(stockMovements)
    .leftJoin(user, eq(stockMovements.actorId, user.id))
    .where(
      and(
        eq(stockMovements.workspaceId, params.workspaceId),
        eq(stockMovements.productId, params.productId),
        cursorFilter
      )
    )
    .orderBy(desc(stockMovements.createdAt), desc(stockMovements.id))
    .limit(params.limit + 1)
}

export async function listMenuNamesUsingIngredient(
  db: AppDatabase,
  workspaceId: string,
  ingredientId: string
): Promise<string[]> {
  const rows = await db
    .select({ name: products.name })
    .from(productIngredients)
    .innerJoin(products, eq(productIngredients.productId, products.id))
    .where(
      and(
        eq(productIngredients.workspaceId, workspaceId),
        eq(productIngredients.ingredientId, ingredientId),
        isNull(productIngredients.deletedAt),
        isNull(products.deletedAt)
      )
    )
    .orderBy(products.name)
    .limit(3)
  return rows.map((row) => row.name)
}
