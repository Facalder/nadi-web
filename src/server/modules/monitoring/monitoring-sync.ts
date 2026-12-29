import 'server-only'
import { ALERT_TIMING } from '@/shared/monitoring-labels'
import { isEscalation, SLOW_INCIDENT_KINDS } from './monitoring-detectors'
import type { IncidentDraft, IncidentRow } from './monitoring.types'

export type IncidentSyncPlan = {
  inserts: IncidentDraft[]
  escalations: Array<{ id: string; draft: IncidentDraft }>
  reopens: Array<{ id: string; draft: IncidentDraft; escalated: boolean }>
  refreshes: Array<{ id: string; draft: IncidentDraft }>
  stillActiveIds: string[]
  resolvedIds: string[]
}

type SyncSource = Pick<
  IncidentRow,
  'id' | 'dedupKey' | 'kind' | 'severity' | 'title' | 'summary' | 'lastDetectedAt'
>

export function planIncidentSync(params: {
  drafts: readonly IncidentDraft[]
  active: readonly SyncSource[]
  recentlyResolved: readonly SyncSource[]
  slowEvaluated: boolean
  now: Date
}): IncidentSyncPlan {
  const plan: IncidentSyncPlan = {
    inserts: [],
    escalations: [],
    reopens: [],
    refreshes: [],
    stillActiveIds: [],
    resolvedIds: []
  }
  const activeByKey = new Map(params.active.map((row) => [row.dedupKey, row]))
  const resolvedByKey = new Map<string, SyncSource>()
  for (const row of params.recentlyResolved) {
    if (!resolvedByKey.has(row.dedupKey)) resolvedByKey.set(row.dedupKey, row)
  }

  const detectedKeys = new Set<string>()
  for (const draft of params.drafts) {
    detectedKeys.add(draft.dedupKey)
    const active = activeByKey.get(draft.dedupKey)
    if (!active) {
      const previous = resolvedByKey.get(draft.dedupKey)
      if (previous) {
        const escalated = isEscalation(previous.severity, draft.severity)
        plan.reopens.push({ id: previous.id, draft, escalated })
      } else {
        plan.inserts.push(draft)
      }
      continue
    }
    if (isEscalation(active.severity, draft.severity)) {
      plan.escalations.push({ id: active.id, draft })
      continue
    }
    plan.stillActiveIds.push(active.id)
    const changed =
      active.severity !== draft.severity ||
      active.title !== draft.title ||
      active.summary !== draft.summary
    if (changed) plan.refreshes.push({ id: active.id, draft })
  }

  const clearBefore = params.now.getTime() - ALERT_TIMING.systemClearMinutes * 60_000
  for (const row of params.active) {
    if (detectedKeys.has(row.dedupKey)) continue
    const cleared = SLOW_INCIDENT_KINDS.has(row.kind)
      ? params.slowEvaluated
      : row.lastDetectedAt.getTime() <= clearBefore
    if (cleared) plan.resolvedIds.push(row.id)
  }
  return plan
}
