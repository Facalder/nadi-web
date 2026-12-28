import 'server-only'
import { and, desc, eq, isNull, like, ne } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import { posTransactions } from '@/server/db/schema'

export async function findVoidableTransactions(
  db: AppDatabase,
  workspaceId: string,
  target: string
) {
  const text = target.replace(/[%_#]/g, '').trim()
  if (!text) return []
  const queueNumber = /^\d{1,4}$/.test(text) ? Number(text) : null
  const rows = await db
    .select({
      id: posTransactions.id,
      receiptNo: posTransactions.receiptNo,
      queueNumber: posTransactions.queueNumber,
      businessDate: posTransactions.businessDate,
      totalIdr: posTransactions.totalIdr
    })
    .from(posTransactions)
    .where(
      and(
        eq(posTransactions.workspaceId, workspaceId),
        isNull(posTransactions.deletedAt),
        ne(posTransactions.status, 'voided'),
        queueNumber === null
          ? like(posTransactions.receiptNo, `%${text}%`)
          : eq(posTransactions.queueNumber, queueNumber)
      )
    )
    .orderBy(desc(posTransactions.transactedAt))
    .limit(6)
  if (queueNumber === null) return rows
  return rows.filter((row) => row.businessDate === rows[0]?.businessDate)
}
