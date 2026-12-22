export type ProbeState = 'ok' | 'degraded' | 'unconfigured'

export type SystemHealthPayload = {
  status: 'ok' | 'degraded'
  service: string
  environment: string
  checks: {
    d1: ProbeState
    cache: {
      driver: 'memory' | 'cloudflare-kv'
      status: ProbeState
    }
    llm: {
      activeRequests: number
      maxConcurrency: number
      cooldownUntilMs: number | null
    }
  }
}
