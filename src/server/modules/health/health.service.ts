import 'server-only'
import { getCacheStore } from '@/server/cache'
import { getServerEnv } from '@/server/env'
import { getLlmPool } from '@/server/llm/gateway'
import type { DependencyProbeStatus, HealthCheckResult, HealthServiceDeps } from './health.types'

async function probeD1(db?: D1Database): Promise<DependencyProbeStatus> {
  if (!db) {
    return 'unconfigured'
  }
  try {
    await db.prepare('SELECT 1 AS ok').first()
    return 'ok'
  } catch {
    return 'degraded'
  }
}

async function probeCache(
  kv?: KVNamespace,
  bindings?: Record<string, unknown>
): Promise<{
  driver: 'memory' | 'cloudflare-kv'
  status: DependencyProbeStatus
}> {
  const store = getCacheStore(kv, bindings)
  try {
    const healthy = await store.ping()
    return {
      driver: store.driver,
      status: healthy ? 'ok' : 'degraded'
    }
  } catch {
    return {
      driver: store.driver,
      status: 'degraded'
    }
  }
}

export async function checkSystemHealth(deps: HealthServiceDeps = {}): Promise<HealthCheckResult> {
  const env = getServerEnv(deps.bindings)
  const [d1Status, cacheStatus] = await Promise.all([
    probeD1(deps.bindings?.DB),
    probeCache(deps.bindings?.CACHE_KV, deps.bindings)
  ])
  const llm = getLlmPool().getSnapshot()
  const isDegraded = d1Status === 'degraded' || cacheStatus.status === 'degraded'

  return {
    status: isDegraded ? 'degraded' : 'ok',
    service: env.APP_NAME,
    environment: env.NODE_ENV,
    checks: {
      d1: d1Status,
      cache: cacheStatus,
      llm
    }
  }
}
