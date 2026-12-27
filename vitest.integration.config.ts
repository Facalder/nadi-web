import path from 'node:path'
import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin'
import { defineConfig } from 'vitest/config'

export default defineConfig(async () => {
  const migrations = await readD1Migrations(path.resolve(__dirname, 'src/server/db/migrations'))
  const rawMaxWorkers = Number(process.env.VITEST_MAX_WORKERS)
  const maxWorkers =
    Number.isInteger(rawMaxWorkers) && rawMaxWorkers > 0
      ? rawMaxWorkers
      : process.env.CI === 'true'
        ? undefined
        : 4

  return {
    resolve: {
      alias: {
        '@': path.resolve(__dirname, 'src'),
        'server-only': path.resolve(__dirname, 'node_modules/server-only/empty.js')
      }
    },
    plugins: [
      cloudflareTest({
        miniflare: {
          compatibilityDate: '2026-12-01',
          compatibilityFlags: ['nodejs_compat'],
          d1Databases: ['DB'],
          kvNamespaces: ['CACHE_KV'],
          r2Buckets: ['R2_BUCKET'],
          bindings: {
            TEST_MIGRATIONS: migrations
          }
        }
      })
    ],
    test: {
      include: ['tests/integration/**/*.test.ts'],
      ...(maxWorkers ? { maxWorkers } : {})
    }
  }
})
