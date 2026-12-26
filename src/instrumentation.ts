import { getServerEnv } from '@/server/env'
import { getPublicEnv } from '@/shared/env'

export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === 'edge') {
    return
  }
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const net = await import('node:net')
    if (typeof net.setDefaultAutoSelectFamilyAttemptTimeout === 'function') {
      net.setDefaultAutoSelectFamilyAttemptTimeout(3000)
    }
  }
  getPublicEnv()
  getServerEnv()
}
