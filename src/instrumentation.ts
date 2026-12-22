import { getServerEnv } from '@/server/env'
import { getPublicEnv } from '@/shared/env'

export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === 'edge') {
    return
  }
  getPublicEnv()
  getServerEnv()
}
