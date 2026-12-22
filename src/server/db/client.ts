import 'server-only'
import { drizzle } from 'drizzle-orm/d1'
import * as relationsAuthPos from './relations-auth-pos'
import * as relationsOpsHitl from './relations-ops-hitl'
import * as tables from './schema'

export const dbSchema = {
  ...tables,
  ...relationsAuthPos,
  ...relationsOpsHitl
}

export function createDbClient(d1: D1Database) {
  return drizzle(d1, { schema: dbSchema })
}

export type AppDatabase = ReturnType<typeof createDbClient>
