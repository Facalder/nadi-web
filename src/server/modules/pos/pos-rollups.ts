import 'server-only'
import { and, eq, sql } from 'drizzle-orm'
import type { BatchItem } from 'drizzle-orm/batch'
import type { AppDatabase } from '@/server/db/client'
import { dailySalesRollups } from '@/server/db/schema'

export type SoldLine = {
  productId: string
  qty: number
  unitPriceIdr: number
  unitCostIdr: number
  discountIdr: number
  lineTotalIdr: number
}

type ProductSales = {
  productId: string
  qty: number
  grossIdr: number
  cogsIdr: number
  discountIdr: number
  netIdr: number
}

export function sumLinesByProduct(lines: readonly SoldLine[]): ProductSales[] {
  const totals = new Map<string, ProductSales>()
  for (const line of lines) {
    const prev = totals.get(line.productId)
    totals.set(line.productId, {
      productId: line.productId,
      qty: (prev?.qty ?? 0) + line.qty,
      grossIdr: (prev?.grossIdr ?? 0) + line.qty * line.unitPriceIdr,
      cogsIdr: (prev?.cogsIdr ?? 0) + line.qty * line.unitCostIdr,
      discountIdr: (prev?.discountIdr ?? 0) + line.discountIdr,
      netIdr: (prev?.netIdr ?? 0) + line.lineTotalIdr
    })
  }
  return Array.from(totals.values())
}

export function buildRollupUpsert(
  db: AppDatabase,
  workspaceId: string,
  businessDate: string,
  item: ProductSales,
  now: Date
): BatchItem<'sqlite'> {
  return db
    .insert(dailySalesRollups)
    .values({
      workspaceId,
      businessDate,
      productId: item.productId,
      unitsSold: item.qty,
      grossRevenueIdr: item.grossIdr,
      discountIdr: item.discountIdr,
      netRevenueIdr: item.netIdr,
      cogsIdr: item.cogsIdr,
      txCount: 1,
      updatedAt: now
    })
    .onConflictDoUpdate({
      target: [
        dailySalesRollups.workspaceId,
        dailySalesRollups.businessDate,
        dailySalesRollups.productId
      ],
      set: {
        unitsSold: sql`${dailySalesRollups.unitsSold} + ${item.qty}`,
        grossRevenueIdr: sql`${dailySalesRollups.grossRevenueIdr} + ${item.grossIdr}`,
        discountIdr: sql`${dailySalesRollups.discountIdr} + ${item.discountIdr}`,
        netRevenueIdr: sql`${dailySalesRollups.netRevenueIdr} + ${item.netIdr}`,
        cogsIdr: sql`${dailySalesRollups.cogsIdr} + ${item.cogsIdr}`,
        txCount: sql`${dailySalesRollups.txCount} + 1`,
        updatedAt: now
      }
    })
}

export function buildRollupReversal(
  db: AppDatabase,
  workspaceId: string,
  businessDate: string,
  item: ProductSales,
  now: Date
): BatchItem<'sqlite'> {
  return db
    .update(dailySalesRollups)
    .set({
      unitsSold: sql`MAX(0, ${dailySalesRollups.unitsSold} - ${item.qty})`,
      grossRevenueIdr: sql`MAX(0, ${dailySalesRollups.grossRevenueIdr} - ${item.grossIdr})`,
      discountIdr: sql`MAX(0, ${dailySalesRollups.discountIdr} - ${item.discountIdr})`,
      netRevenueIdr: sql`MAX(0, ${dailySalesRollups.netRevenueIdr} - ${item.netIdr})`,
      cogsIdr: sql`MAX(0, ${dailySalesRollups.cogsIdr} - ${item.cogsIdr})`,
      txCount: sql`MAX(0, ${dailySalesRollups.txCount} - 1)`,
      updatedAt: now
    })
    .where(
      and(
        eq(dailySalesRollups.workspaceId, workspaceId),
        eq(dailySalesRollups.businessDate, businessDate),
        eq(dailySalesRollups.productId, item.productId)
      )
    )
}
