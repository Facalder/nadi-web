import { describe, expect, it } from 'vitest'
import { computeDeterministicForecasts } from '@/server/modules/forecast/forecast-engine'
import { addDaysToDateKey } from '@/shared/calendar-dates'

describe('Forecast engine deterministik', () => {
  it('menghitung proyeksi dengan faktor kalender gajian berulang dan skor risiko stockout', () => {
    const now = new Date('2026-12-24T10:00:00.000Z')
    const results = computeDeterministicForecasts({
      products: [
        {
          id: 'p1',
          name: 'Es Kopi Susu',
          stockQty: 15,
          minStockThreshold: 5,
          maxStockThreshold: 100
        }
      ],
      rollups: [
        { businessDate: '2026-12-22', productId: 'p1', unitsSold: 10 },
        { businessDate: '2026-12-23', productId: 'p1', unitsSold: 10 }
      ],
      calendarEvents: [
        {
          eventDate: '2026-01-25',
          title: 'Tanggal Gajian',
          eventCategory: 'payday',
          impactWeightBps: 15000,
          isRecurringMonthly: true
        }
      ],
      horizonDays: 2,
      horizonType: 'daily',
      timezone: 'Asia/Jakarta',
      now
    })

    expect(results).toHaveLength(2)
    expect(results[0]?.targetDate).toBe(addDaysToDateKey('2026-12-24', 1))
    expect(results[0]?.predictedUnits).toBe(15)
    expect(results[0]?.calendarFactors[0]?.title).toBe('Tanggal Gajian')
    expect(results[0]?.stockoutRiskScore).toBe(95)
  })
})
