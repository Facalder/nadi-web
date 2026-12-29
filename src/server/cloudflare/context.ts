import 'server-only'
import { getCloudflareContext } from '@opennextjs/cloudflare'

export type RuntimeBindings = {
  DB?: D1Database
  CACHE_KV?: KVNamespace
  R2_BUCKET?: R2Bucket
  CF_VERSION_METADATA?: { id: string }
  [key: string]: unknown
}

export async function getRuntimeBindings(): Promise<RuntimeBindings> {
  try {
    const context = await getCloudflareContext({ async: true })
    return (context.env ?? {}) as RuntimeBindings
  } catch {
    return {}
  }
}
