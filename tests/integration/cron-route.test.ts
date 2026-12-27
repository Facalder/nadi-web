import { beforeAll, describe, expect, it } from 'vitest'
import { createApiApp } from '@/server/api/app'
import { createScheduledHandler } from '@/worker/scheduled'
import { prepareTestDatabase, testBindings } from '../support/store-fixture'

const CRON_SECRET = 'test-cron-secret-minimum-32-characters'

function callCron(env: Record<string, unknown>, authorization?: string) {
  return createApiApp().request(
    'http://localhost:3000/api/v1/internal/cron',
    {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(authorization ? { authorization } : {})
      },
      body: JSON.stringify({ cron: '0 18 * * *' })
    },
    env
  )
}

beforeAll(prepareTestDatabase)

describe('Pemicu jadwal otomatis', () => {
  it('tertutup bila rahasia belum diisi atau salah', async () => {
    const env = { ...testBindings, CRON_SECRET }

    expect((await callCron(testBindings, `Bearer ${CRON_SECRET}`)).status).toBe(404)
    expect((await callCron(env)).status).toBe(401)
    expect((await callCron(env, 'Bearer salah')).status).toBe(401)
  })

  it('menjalankan pemeriksaan saat Cloudflare memanggil jadwal', async () => {
    const env = { ...testBindings, CRON_SECRET }
    const statuses: number[] = []
    const scheduled = createScheduledHandler(async (request: Request) => {
      const response = await createApiApp().request(request, undefined, env)
      statuses.push(response.status)
      return response
    })

    await scheduled({ cron: '0 18 * * *' }, env, {})

    expect(statuses).toEqual([200])
  })

  it('menandai jadwal gagal bila server menolak, agar terlihat di log Cloudflare', async () => {
    const scheduled = createScheduledHandler(async () => new Response(null, { status: 500 }))

    await expect(scheduled({ cron: '0 18 * * *' }, { CRON_SECRET }, {})).rejects.toThrow('500')
    await expect(scheduled({ cron: '0 18 * * *' }, {}, {})).rejects.toThrow('CRON_SECRET')
  })
})
