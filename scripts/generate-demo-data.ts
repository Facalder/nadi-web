import { mkdirSync, writeFileSync } from 'node:fs'
import { basename, dirname, resolve, sep } from 'node:path'

function createSeededRng(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (1664525 * state + 1013904223) >>> 0
    return state / 4294967296
  }
}

const DOW_MULTIPLIER = [1.35, 0.8, 0.85, 0.95, 1.0, 1.2, 1.4] as const

const MENU_ITEMS = [
  { name: 'Kopi Susu Gula Aren', price: 24000, weight: 0.42 },
  { name: 'Croissant Butter', price: 26000, weight: 0.25 },
  { name: 'Americano Dingin', price: 20000, weight: 0.2 },
  { name: 'Es Teh Leci', price: 18000, weight: 0.1 },
  { name: 'Matcha Tart', price: 32000, weight: 0.03 }
] as const

function formatYmd(date: Date): string {
  return date.toISOString().slice(0, 10)
}

export function generateDemoTransactionsCsv(
  referenceDate = new Date('2026-12-26T00:00:00Z')
): string {
  const rng = createSeededRng(20260426)
  const lines: string[] = ['date,receipt_no,product_name,qty,unit_price_idr,payment_method']
  let receiptSeq = 1000

  for (let dayOffset = 56; dayOffset >= 1; dayOffset -= 1) {
    const day = new Date(referenceDate.getTime() - dayOffset * 86_400_000)
    const dateStr = formatYmd(day)
    const dow = day.getUTCDay()
    const dom = day.getUTCDate()
    const isPayday = dom >= 25 && dom <= 28
    const baseTx = Math.round(14 * DOW_MULTIPLIER[dow] * (isPayday ? 1.3 : 1))

    for (let t = 0; t < baseTx; t += 1) {
      receiptSeq += 1
      const receiptNo = `DEMO-${dateStr.replaceAll('-', '')}-${receiptSeq}`
      const method = rng() < 0.55 ? 'qris' : 'cash'
      const roll = rng()

      if (roll < 0.32) {
        lines.push(`${dateStr},${receiptNo},Kopi Susu Gula Aren,1,24000,${method}`)
        lines.push(`${dateStr},${receiptNo},Croissant Butter,1,26000,${method}`)
        continue
      }

      let cursor = 0
      let picked: (typeof MENU_ITEMS)[number] = MENU_ITEMS[0]
      for (const item of MENU_ITEMS) {
        cursor += item.weight
        if (roll <= cursor) {
          picked = item
          break
        }
      }
      const qty = rng() < 0.2 ? 2 : 1
      lines.push(`${dateStr},${receiptNo},${picked.name},${qty},${picked.price},${method}`)
    }
  }

  return `${lines.join('\n')}\n`
}

if (import.meta.main) {
  const baseDir = resolve(process.cwd(), 'tmp')
  const requested = process.argv[2] ?? 'demo-transactions.csv'
  const safeName = basename(requested).replace(/[^a-zA-Z0-9._-]/g, '_') || 'demo-transactions.csv'
  const outPath = resolve(baseDir, safeName)
  if (!outPath.startsWith(`${baseDir}${sep}`)) {
    throw new Error('Output path must stay inside tmp/')
  }
  mkdirSync(dirname(outPath), { recursive: true })
  const csv = generateDemoTransactionsCsv()
  writeFileSync(outPath, csv, 'utf8')
  const rows = csv.trim().split('\n').length - 1
  process.stdout.write(`Generated ${rows} demo transaction rows at ${outPath}\n`)
}
