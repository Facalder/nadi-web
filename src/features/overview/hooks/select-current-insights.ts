import type { OverviewInsight } from '../types'

export function selectCurrentInsights<T extends Pick<OverviewInsight, 'runId' | 'healthStatus'>>(
  items: readonly T[],
  hasLowStock: boolean
): T[] {
  const latestRunId = items[0]?.runId
  return items.filter(
    (item) => item.runId === latestRunId && !(hasLowStock && item.healthStatus === 'healthy')
  )
}
