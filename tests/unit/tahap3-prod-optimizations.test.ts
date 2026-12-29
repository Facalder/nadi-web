import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { getServerEnv, resetServerEnvCache } from '@/server/env'
import {
  extractSchemaEnvKeys,
  FORBIDDEN_SECRET_KEYS,
  inspectDevVarsForOverlap,
  inspectEnvCompleteness,
  inspectEnvTextForLeaks
} from '../../scripts/check-prod-env-leak'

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

  it('menjaga .env.example, .env.remote.example, .env.production, dan .dev.vars.example lengkap tanpa tumpang tindih', () => {
    expect(
      inspectEnvTextForLeaks(
        '.env.production',
        'NEXT_PUBLIC_APP_URL=http://localhost:3000\nCACHE_DRIVER=memory\nDEV_ALLOWED_ORIGINS=http://192.168.1.10:3000\nAPP_NAME=a\nAPP_NAME=b'
      ).map((f) => f.key)
    ).toEqual(['NEXT_PUBLIC_APP_URL', 'CACHE_DRIVER', 'DEV_ALLOWED_ORIGINS', 'APP_NAME'])

    expect(
      inspectDevVarsForOverlap('.dev.vars', 'BETTER_AUTH_SECRET=ok\nAI_MODEL_ID=shadow').map(
        (f) => f.key
      )
    ).toEqual(['AI_MODEL_ID'])

    const rootDir = process.cwd()
    const secretSet = new Set<string>([...FORBIDDEN_SECRET_KEYS, 'NODE_ENV'])
    const schemaKeys = Array.from(
      new Set([
        ...extractSchemaEnvKeys(readFileSync(resolve(rootDir, 'src/server/env.ts'), 'utf8')),
        ...extractSchemaEnvKeys(readFileSync(resolve(rootDir, 'src/shared/env.ts'), 'utf8'))
      ])
    ).filter((key) => !secretSet.has(key))

    const templates = ['.env.example', '.env.remote.example', '.env.production'].filter((file) =>
      existsSync(resolve(rootDir, file))
    )
    for (const file of templates) {
      const text = readFileSync(resolve(rootDir, file), 'utf8')
      expect(inspectEnvTextForLeaks(file, text)).toEqual([])
      expect(inspectEnvCompleteness(file, text, schemaKeys)).toEqual([])
    }
    expect(
      inspectDevVarsForOverlap(
        '.dev.vars.example',
        readFileSync(resolve(rootDir, '.dev.vars.example'), 'utf8')
      )
    ).toEqual([])
  })
})
