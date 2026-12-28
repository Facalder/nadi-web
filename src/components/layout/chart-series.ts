export const CHART_COLORS = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
  'var(--chart-6)',
  'var(--chart-7)',
  'var(--chart-8)'
] as const

export const CHART_BAR_CLASSES = [
  'bg-chart-1',
  'bg-chart-2',
  'bg-chart-3',
  'bg-chart-4',
  'bg-chart-5',
  'bg-chart-6',
  'bg-chart-7',
  'bg-chart-8'
] as const

export function chartColorAt(index: number): string {
  return CHART_COLORS[Math.max(0, index) % CHART_COLORS.length]
}

export function chartBarClassAt(index: number): string {
  return CHART_BAR_CLASSES[Math.max(0, index) % CHART_BAR_CLASSES.length]
}

export const FLOW_SERIES = [
  { key: 'inflow', label: 'Uang masuk', color: 'var(--chart-3)' },
  { key: 'outflow', label: 'Uang keluar', color: 'var(--chart-2)' }
] as const

export const LINE_SERIES = [
  { key: 'actual', label: 'Kenyataan', color: 'var(--chart-1)' },
  { key: 'predicted', label: 'Perkiraan', color: 'var(--chart-5)' }
] as const
