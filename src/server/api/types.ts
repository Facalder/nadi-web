import 'server-only'
import type { RuntimeBindings } from '@/server/cloudflare/context'

export type AppEnv = {
  Bindings: RuntimeBindings
  Variables: {
    requestId: string
    bindings: RuntimeBindings
  }
}
