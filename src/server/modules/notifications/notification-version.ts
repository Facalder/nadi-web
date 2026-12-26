import 'server-only'
import type { RuntimeBindings } from '@/server/cloudflare/context'

function versionKey(workspaceId: string, userId?: string | null): string {
  return userId ? `notif:ver:${workspaceId}:u:${userId}` : `notif:ver:${workspaceId}`
}

async function readVersionKey(key: string, bindings: RuntimeBindings): Promise<string> {
  if (!bindings.CACHE_KV) return '0'
  try {
    return (await bindings.CACHE_KV.get(key)) ?? '0'
  } catch {
    return '0'
  }
}

export async function getNotificationVersion(
  workspaceId: string,
  bindings: RuntimeBindings,
  userId?: string | null
): Promise<string> {
  if (!userId) {
    return readVersionKey(versionKey(workspaceId), bindings)
  }
  const [broadcast, personal] = await Promise.all([
    readVersionKey(versionKey(workspaceId), bindings),
    readVersionKey(versionKey(workspaceId, userId), bindings)
  ])
  return `${broadcast}:${personal}`
}

export async function bumpNotificationVersion(
  workspaceId: string,
  bindings: RuntimeBindings,
  userId?: string | null
): Promise<string> {
  const next = `${Date.now()}`
  if (!bindings.CACHE_KV) return next
  try {
    await bindings.CACHE_KV.put(versionKey(workspaceId, userId), next, { expirationTtl: 86_400 })
  } catch {
    return next
  }
  return next
}
