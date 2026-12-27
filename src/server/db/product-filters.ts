import 'server-only'
import { and, eq, isNull } from 'drizzle-orm'
import { products } from './schema'

export function activeProductFilter() {
  return and(eq(products.isActive, true), isNull(products.archivedAt), isNull(products.deletedAt))
}
