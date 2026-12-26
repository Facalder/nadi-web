import { describe, expect, it } from 'vitest'
import { computePurchasePlan } from '@/server/modules/forecast/purchase-plan'

type PlanInput = Parameters<typeof computePurchasePlan>[0]
type PlanProduct = PlanInput['products'][number]

function product(id: string, over: Partial<PlanProduct> = {}): PlanProduct {
  return {
    id,
    name: id,
    unit: 'pcs',
    itemType: 'finished_good',
    stockQty: 0,
    minStockThreshold: 0,
    maxStockThreshold: null,
    ...over
  }
}

function plan(over: Partial<PlanInput>) {
  return computePurchasePlan({
    now: new Date('2027-07-05T03:00:00.000Z'),
    timezone: 'Asia/Jakarta',
    products: [],
    recipes: [],
    rollups: [],
    calendarEvents: [],
    supply: new Map(),
    openOrders: new Map(),
    ...over
  })
}

const latte = product('latte')
const milk = product('susu', {
  itemType: 'raw_material',
  unit: 'ml',
  stockQty: 7000,
  minStockThreshold: 1000
})
const latteWithMilk = {
  products: [latte, milk],
  recipes: [{ productId: 'latte', ingredientId: 'susu', qtyRequired: 200 }],
  rollups: [
    { businessDate: '2027-07-01', productId: 'latte', unitsSold: 10 },
    { businessDate: '2027-07-02', productId: 'latte', unitsSold: 10 }
  ],
  supply: new Map([
    ['susu', { supplierId: 's1', supplierName: 'Koperasi', leadTimeDays: 2, unitCostIdr: 20 }]
  ])
}

describe('Rencana belanja', () => {
  it('menghitung kapan bahan habis, batas beli, dan jumlah dari penjualan menunya', () => {
    const { items, hasSalesData } = plan(latteWithMilk)

    expect(hasSalesData).toBe(true)
    expect(items).toEqual([
      {
        productId: 'susu',
        name: 'susu',
        unit: 'ml',
        stockQty: 7000,
        runOutDate: '2027-07-09',
        orderByDate: '2027-07-07',
        suggestedQty: 23600,
        openOrderQty: 0,
        leadTimeDays: 2,
        supplierId: 's1',
        supplierName: 'Koperasi',
        unitCostIdr: 20,
        dailyDemand: 2114.3,
        salesDays: 4
      }
    ])
  })

  it('tidak menyarankan beli lagi bila pesanan yang berjalan sudah mencukupi', () => {
    expect(plan({ ...latteWithMilk, openOrders: new Map([['susu', 30000]]) }).items).toEqual([])
  })

  it('tanpa data penjualan hanya menyarankan barang yang sudah menyentuh batas minimum', () => {
    const { items, hasSalesData } = plan({
      products: [
        product('gelas', { stockQty: 2, minStockThreshold: 10, maxStockThreshold: 50 }),
        product('sedotan', { stockQty: 100, minStockThreshold: 10 })
      ]
    })

    expect(hasSalesData).toBe(false)
    expect(items.map((item) => [item.productId, item.runOutDate, item.suggestedQty])).toEqual([
      ['gelas', null, 48]
    ])
    expect(items[0]?.orderByDate).toBe('2027-07-05')
    expect(items[0]?.leadTimeDays).toBe(2)
  })

  it('tidak melewati batas maksimum stok', () => {
    const capped = { ...milk, maxStockThreshold: 10000 }
    const { items } = plan({ ...latteWithMilk, products: [latte, capped] })

    expect(items[0]?.suggestedQty).toBe(3000)
  })

  it('menghitung hari tanpa penjualan sebagai nol agar tidak belanja berlebihan', () => {
    const sold = (day: number, productId: string, unitsSold: number) => ({
      businessDate: `2027-07-0${day}`,
      productId,
      unitsSold
    })
    const { menus } = plan({
      products: [product('jarang'), product('laris')],
      rollups: [
        sold(1, 'jarang', 10),
        sold(1, 'laris', 4),
        sold(2, 'laris', 4),
        sold(3, 'laris', 4),
        sold(4, 'laris', 4)
      ]
    })

    expect(menus.find((menu) => menu.productId === 'jarang')?.tomorrowUnits).toBe(3)
    expect(menus.find((menu) => menu.productId === 'laris')?.tomorrowUnits).toBe(4)
  })

  it('mendaftar hari ramai dari kalender dalam 14 hari ke depan', () => {
    const { busyDays } = plan({
      now: new Date('2027-08-10T03:00:00.000Z'),
      calendarEvents: [
        {
          workspaceId: null,
          eventDate: '2027-08-17',
          title: 'Hari Kemerdekaan RI',
          eventCategory: 'national_holiday',
          impactWeightBps: 13500,
          isRecurringMonthly: false
        }
      ]
    })

    expect(busyDays).toEqual([
      { date: '2027-08-17', titles: ['Hari Kemerdekaan RI'], upliftPercent: 35 }
    ])
  })
})
