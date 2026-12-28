import 'server-only'
import type { BatchItem } from 'drizzle-orm/batch'
import type { AppDatabase } from '@/server/db/client'

export async function collectBatchStatements(
  db: AppDatabase,
  write: (collector: AppDatabase) => Promise<void>
): Promise<BatchItem<'sqlite'>[]> {
  const statements: BatchItem<'sqlite'>[] = []
  const collector = new Proxy(db, {
    get(target, key) {
      if (key !== 'batch') return Reflect.get(target, key)
      return async (items: BatchItem<'sqlite'>[]) => {
        statements.push(...items)
        return []
      }
    }
  })
  await write(collector)
  return statements
}
