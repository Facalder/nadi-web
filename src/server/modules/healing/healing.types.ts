import 'server-only'
import type {
  HealingPlaybookKey,
  HealingScope,
  HealingStatus,
  HealingTrigger
} from '@/shared/healing-schemas'

export type HealingExecutionRow = {
  id: string
  slotKey: string
  scope: HealingScope
  workspaceId: string | null
  playbookKey: HealingPlaybookKey
  trigger: HealingTrigger
  status: HealingStatus
  affectedCount: number
  beforeJson: string
  afterJson: string
  summary: string
  errorCode: string | null
  startedAt: Date
  completedAt: Date | null
}

export type PlaybookHistorySnapshot = {
  recentStatuses: HealingStatus[]
  runsInLastHour: number
  lastStartedAtMs: number | null
}

export type PlaybookExecutionOutcome = {
  status: 'succeeded' | 'skipped' | 'blocked_blast_radius'
  affectedCount: number
  before: Record<string, unknown>
  after: Record<string, unknown>
  summary: string
}
