import { describe, expect, it } from 'vitest'
import { getServerEnv, resetServerEnvCache } from '@/server/env'
import { inspectEnvTextForLeaks } from '../../scripts/check-prod-env-leak'

describe('Optimasi produksi Tahap 3', () => {
  it('meng-cache hasil getServerEnv per objek bindings tanpa mem-parse ulang', () => {
    resetServerEnvCache()
    const bindings = { APP_NAME: 'Nadi Cache Test' }
    const first = getServerEnv(bindings)
    const second = getServerEnv(bindings)
    const other = getServerEnv({ APP_NAME: 'Nadi Cache Other' })

    expect(first).toBe(second)
    expect(other).not.toBe(first)
    expect(first.APP_NAME).toBe('Nadi Cache Test')
    expect(other.APP_NAME).toBe('Nadi Cache Other')

    resetServerEnvCache()
    const afterReset = getServerEnv(bindings)
    expect(afterReset).not.toBe(first)
  })

  it('mendeteksi nama kunci rahasia dan driver lokal tanpa menyertakan nilainya', () => {
    const secretSentinel = 'super-secret-value-never-print-123'
    const findings = inspectEnvTextForLeaks(
      '.env',
      [
        'APP_NAME=nadi-web',
        `BETTER_AUTH_SECRET=${secretSentinel}`,
        'RESEND_API_KEY=',
        'RATE_LIMIT_DRIVER=memory',
        '# OPENROUTER_API_KEY=ignored-comment'
      ].join('\n')
    )

    expect(findings.map((f) => f.key)).toEqual(['BETTER_AUTH_SECRET', 'RATE_LIMIT_DRIVER'])
    expect(JSON.stringify(findings)).not.toContain(secretSentinel)
  })
})
