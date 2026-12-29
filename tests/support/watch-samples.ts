import type {
  AlertCandidate,
  IncidentRow,
  WatchSignals
} from '@/server/modules/monitoring/monitoring.types'

export const NOW = new Date('2026-12-28T05:00:00.000Z')
export const minutesAgo = (minutes: number) => new Date(NOW.getTime() - minutes * 60_000)

export function makeSignals(overrides: Partial<WatchSignals> = {}): WatchSignals {
  return {
    now: NOW,
    today: '2026-12-28',
    maintenanceActive: false,
    aiPaused: false,
    stores: { withoutMenu: [], voids: [], salesStopped: [], aiRuns: [], imports: [] },
    system: {
      cronRuns: [0, 5, 10].map((age) => ({
        status: 'completed' as const,
        startedAt: minutesAgo(age),
        errorCode: null
      })),
      errors: [],
      aiRuns: { completed: 4, failed: 0 },
      backlog: { stores: 0, oldestDueAt: null }
    },
    tokens: { last24h: 1000, previous7d: 7000 },
    ...overrides
  }
}

export function makeIncident(overrides: Partial<IncidentRow> = {}): IncidentRow {
  return {
    id: 'incident-1',
    dedupKey: 'store_high_void:ws-1',
    kind: 'store_high_void',
    scope: 'store',
    severity: 'warning',
    status: 'open',
    workspaceId: 'ws-1',
    workspaceName: 'Kopi Senja',
    title: '30% transaksi Kopi Senja dibatalkan',
    summary: '3 dari 10 transaksi batal.',
    cause: 'Aturan',
    action: 'Aturan',
    metricsJson: '{"persen_batal":30}',
    analysisSource: 'rule',
    analysisAttempts: 0,
    detectionCount: 1,
    openedAt: minutesAgo(60),
    lastDetectedAt: minutesAgo(5),
    acknowledgedAt: null,
    acknowledgedByName: null,
    acknowledgedNote: null,
    resolvedAt: null,
    ...overrides
  }
}

export function makeCandidate(overrides: Partial<AlertCandidate> = {}): AlertCandidate {
  return {
    incidentId: 'incident-1',
    severity: 'warning',
    openedAt: minutesAgo(45),
    seenAt: null,
    emailAttemptedAt: null,
    emailedAt: null,
    emailCount: 0,
    ...overrides
  }
}
