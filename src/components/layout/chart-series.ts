export const FLOW_SERIES = [
  { key: 'inflow', label: 'Uang masuk', color: 'var(--chart-1)' },
  { key: 'outflow', label: 'Uang keluar', color: 'var(--chart-2)' }
] as const

export const LINE_SERIES = [
  { key: 'actual', label: 'Kenyataan', color: 'var(--chart-1)' },
  { key: 'predicted', label: 'Perkiraan', color: 'var(--chart-2)' }
] as const
