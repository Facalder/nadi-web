import 'server-only'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { LlmPoolSnapshot } from '@/server/llm/types'

export type DependencyProbeStatus = 'ok' | 'degraded' | 'unconfigured'

export type HealthCheckResult = {
  status: 'ok' | 'degraded'
  service: string
  environment: string
  checks: {
    d1: DependencyProbeStatus
    cache: {
      driver: 'memory' | 'cloudflare-kv'
      status: DependencyProbeStatus
    }
    llm: LlmPoolSnapshot
  }
}

export type HealthServiceDeps = {
  bindings?: RuntimeBindings
}
