import 'server-only'
import { incidentScopeOf } from '@/shared/monitoring-labels'
import type { IncidentKind, IncidentMetrics, IncidentSeverity } from '@/shared/monitoring-schemas'
import type { IncidentDraft, StoreRef } from './monitoring.types'

type DraftBody = {
  severity: IncidentSeverity
  title: string
  summary: string
  cause: string
  action: string
  metrics: IncidentMetrics
}

export function percentOf(part: number, total: number): number {
  return total > 0 ? Math.round((part / total) * 100) : 0
}

export function toDraft(kind: IncidentKind, body: DraftBody, store?: StoreRef): IncidentDraft {
  return {
    kind,
    scope: incidentScopeOf(kind),
    dedupKey: `${kind}:${store?.workspaceId ?? 'platform'}`,
    workspaceId: store?.workspaceId ?? null,
    workspaceName: store?.workspaceName ?? null,
    ...body
  }
}
