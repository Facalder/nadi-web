import { beforeAll, describe, expect, it } from 'vitest'
import { createStore, prepareTestDatabase } from '../support/store-fixture'

describe('Jadwal pemeriksaan kustom di governance policy', () => {
  beforeAll(prepareTestDatabase)

  it('menyimpan interval menit, jam, dan hari serta menolak angka di luar rentang', async () => {
    const { owner } = await createStore('Kedai Jadwal Kustom')

    const fifteenMin = await owner<{
      scanIntervalMinutes: number
      nextScheduledScanAt: string | null
    }>('PATCH', '/governance/policy', { scanIntervalMinutes: 15 })
    expect(fifteenMin.status).toBe(200)
    expect(fifteenMin.data.scanIntervalMinutes).toBe(15)
    expect(fifteenMin.data.nextScheduledScanAt).toBeTruthy()

    const fetched = await owner<{ scanIntervalMinutes: number }>('GET', '/governance/policy')
    expect(fetched.status).toBe(200)
    expect(fetched.data.scanIntervalMinutes).toBe(15)

    const twelveHours = await owner<{ scanIntervalMinutes: number; scanIntervalHours: number }>(
      'PATCH',
      '/governance/policy',
      { scanIntervalMinutes: 720 }
    )
    expect(twelveHours.status).toBe(200)
    expect(twelveHours.data.scanIntervalMinutes).toBe(720)
    expect(twelveHours.data.scanIntervalHours).toBe(12)

    const fiveDays = await owner<{ scanIntervalMinutes: number }>('PATCH', '/governance/policy', {
      scanIntervalMinutes: 7200
    })
    expect(fiveDays.status).toBe(200)
    expect(fiveDays.data.scanIntervalMinutes).toBe(7200)

    const tooLow = await owner('PATCH', '/governance/policy', { scanIntervalMinutes: 4 })
    expect(tooLow.status).toBe(422)

    const tooHigh = await owner('PATCH', '/governance/policy', { scanIntervalMinutes: 43201 })
    expect(tooHigh.status).toBe(422)
  })
})
