import type { ChatChartKind } from '../types'

const RULES: ReadonlyArray<{ kind: ChatChartKind; pattern: RegExp }> = [
  {
    kind: 'hours',
    pattern: /\bjam\s+(ramai|sibuk|puncak|paling)|\bramai\s+jam|\bjam\b.*\bramai\b/i
  },
  { kind: 'menus', pattern: /terlaris|paling\s+(laku|laris)|menu\s+(favorit|terbaik|populer)/i },
  { kind: 'payment', pattern: /cara\s+bayar|metode\s+(pembayaran|bayar)|\bqris\b/i },
  { kind: 'expense', pattern: /pengeluaran|biaya|beban\s+(usaha|operasional)/i },
  { kind: 'flow', pattern: /arus\s+kas|uang\s+(masuk|keluar)|cashflow/i },
  { kind: 'sales', pattern: /omzet|penjualan|pendapatan|jualan|grafik|chart|tren\b/i }
]

export function detectChatChart(text: string): ChatChartKind | null {
  for (const rule of RULES) {
    if (rule.pattern.test(text)) return rule.kind
  }
  return null
}

export function detectChatChartDays(text: string): number {
  const days = /(\d{1,3})\s*hari/i.exec(text)
  if (days) return Math.min(90, Math.max(7, Number(days[1])))
  if (/bulan/i.test(text)) return 30
  return 7
}
