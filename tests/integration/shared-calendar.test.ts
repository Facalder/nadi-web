import { beforeAll, describe, expect, it } from 'vitest'
import { createStore, prepareTestDatabase } from '../support/store-fixture'

type CalendarItem = {
  id: string
  workspaceId: string | null
  eventDate: string
  title: string
  eventCategory: string
  isRecurringMonthly: boolean
}

beforeAll(prepareTestDatabase)

describe('Libur nasional dan gajian bawaan', () => {
  it('langsung ada di toko baru tanpa menekan tombol, termasuk Lebaran 2027', async () => {
    const { owner } = await createStore()
    const res = await owner<{ items: CalendarItem[] }>(
      'GET',
      '/forecast/calendar?fromDate=2027-03-01&toDate=2027-03-31&limit=100'
    )

    expect(res.status).toBe(200)
    const holidays = res.data.items.filter((item) => item.eventCategory === 'national_holiday')
    expect(holidays.map((item) => item.eventDate)).toEqual([
      '2027-03-08',
      '2027-03-09',
      '2027-03-10',
      '2027-03-11',
      '2027-03-12',
      '2027-03-15',
      '2027-03-25',
      '2027-03-26',
      '2027-03-28'
    ])
    expect(holidays.every((item) => item.workspaceId === null)).toBe(true)
    expect(
      res.data.items.filter((item) => item.eventCategory === 'payday' && item.isRecurringMonthly)
    ).toHaveLength(2)
  })

  it('tidak bisa diubah atau dihapus oleh toko, dan tombol isi libur sudah tidak ada', async () => {
    const { owner } = await createStore()
    const res = await owner<{ items: CalendarItem[] }>(
      'GET',
      '/forecast/calendar?fromDate=2027-08-17&toDate=2027-08-17&limit=100'
    )
    const independence = res.data.items.find((item) => item.eventDate === '2027-08-17')

    expect(independence).toBeDefined()
    const path = `/forecast/calendar/${independence?.id}`
    expect((await owner('PATCH', path, { title: 'Diubah' })).status).toBeGreaterThanOrEqual(400)
    expect((await owner('DELETE', path)).status).toBeGreaterThanOrEqual(400)
    expect((await owner('POST', '/forecast/calendar/seed-indonesia')).status).toBe(404)
  })
})
