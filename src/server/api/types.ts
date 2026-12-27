import 'server-only'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AuthActor } from '@/server/modules/auth/auth.types'

export type RequestTimings = {
  sessionMs?: number
  rbacMs?: number
}

export type AppEnv = {
  Bindings: RuntimeBindings
  Variables: {
    requestId: string
    bindings: RuntimeBindings
    actor: AuthActor | null
    timings?: RequestTimings
  }
}
