import path from 'node:path'
import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin'
import { defineConfig } from 'vitest/config'

export default defineConfig(async () => {
  const migrations = await readD1Migrations(path.resolve(__dirname, 'src/server/db/migrations'))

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
      include: ['tests/integration/**/*.test.ts']
    }
  }
})
