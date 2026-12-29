import { z } from 'zod'

export const HEALING_SCOPES = ['platform', 'workspace'] as const
export type HealingScope = (typeof HEALING_SCOPES)[number]

export const HEALING_TRIGGERS = ['cron', 'opportunistic', 'manual'] as const
export type HealingTrigger = (typeof HEALING_TRIGGERS)[number]

export const HEALING_STATUSES = [
  'running',
  'succeeded',
  'skipped',
  'blocked_blast_radius',
  'blocked_circuit_open',
  'failed'
] as const
export type HealingStatus = (typeof HEALING_STATUSES)[number]

export const PLATFORM_PLAYBOOK_KEYS = [
  'platform_stale_watch_runs',
  'platform_stale_broadcast_leases',
  'platform_stale_ai_runs'
] as const
export type PlatformPlaybookKey = (typeof PLATFORM_PLAYBOOK_KEYS)[number]

export const WORKSPACE_PLAYBOOK_KEYS = ['workspace_stale_ai_runs'] as const
export type WorkspacePlaybookKey = (typeof WORKSPACE_PLAYBOOK_KEYS)[number]

export const HEALING_PLAYBOOK_KEYS = [
  ...PLATFORM_PLAYBOOK_KEYS,
  ...WORKSPACE_PLAYBOOK_KEYS
] as const
export type HealingPlaybookKey = (typeof HEALING_PLAYBOOK_KEYS)[number]

export const HEALING_LIMITS = {
  maxAffectedPerRun: 25,
  maxRunsPerHour: 3,
  circuitBreakerFailures: 2,
  cooldownMinutes: 5,
  staleRunMinutes: 15
} as const

export const runPlatformHealingSchema = z
  .object({
    playbook: z.enum(PLATFORM_PLAYBOOK_KEYS).optional()
  })
  .strict()
export type RunPlatformHealingInput = z.infer<typeof runPlatformHealingSchema>

export const runWorkspaceHealingSchema = z
  .object({
    playbook: z.enum(WORKSPACE_PLAYBOOK_KEYS).optional()
  })
  .strict()
export type RunWorkspaceHealingInput = z.infer<typeof runWorkspaceHealingSchema>

export const listHealingQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20)
})
export type ListHealingQuery = z.infer<typeof listHealingQuerySchema>

export type SelfHealExecutionDto = {
  id: string
  scope: HealingScope
  workspaceId: string | null
  playbookKey: HealingPlaybookKey
  trigger: HealingTrigger
  status: HealingStatus
  affectedCount: number
  before: Record<string, number | string | boolean>
  after: Record<string, number | string | boolean>
  summary: string
  errorCode: string | null
  startedAt: string
  completedAt: string | null
}

export type HealingGuardDecision =
  | 'allow'
  | 'blocked_circuit_open'
  | 'blocked_rate_limit'
  | 'skipped_cooldown'

export function evaluateHealingGuard(params: {
  recentStatuses: readonly HealingStatus[]
  runsInLastHour: number
  lastStartedAtMs: number | null
  nowMs: number
  cooldownMinutes?: number
}): HealingGuardDecision {
  const streak = params.recentStatuses.slice(0, HEALING_LIMITS.circuitBreakerFailures)
  if (
    streak.length >= HEALING_LIMITS.circuitBreakerFailures &&
    streak.every((status) => status === 'failed')
  ) {
    return 'blocked_circuit_open'
  }
  if (params.runsInLastHour >= HEALING_LIMITS.maxRunsPerHour) {
    return 'blocked_rate_limit'
  }
  const cooldownMs = (params.cooldownMinutes ?? HEALING_LIMITS.cooldownMinutes) * 60_000
  if (params.lastStartedAtMs !== null && params.nowMs - params.lastStartedAtMs < cooldownMs) {
    return 'skipped_cooldown'
  }
  return 'allow'
}

export function evaluateBlastRadius(
  affectedCount: number,
  maxAllowed: number = HEALING_LIMITS.maxAffectedPerRun
): 'allow' | 'blocked_blast_radius' {
  return affectedCount > maxAllowed ? 'blocked_blast_radius' : 'allow'
}

const SENSITIVE_KEY_RE = /(email|phone|whatsapp|password|secret|token|address|message|note|name)/i
const PII_VALUE_RE = /(@|(?:\+62|62|08)\d{7,}|bearer\s)/i

export function sanitizeHealingSnapshot(
  raw: Record<string, unknown>
): Record<string, number | string | boolean> {
  const safe: Record<string, number | string | boolean> = {}
  for (const [key, value] of Object.entries(raw)) {
    if (SENSITIVE_KEY_RE.test(key)) continue
    if (typeof value === 'number' && Number.isFinite(value)) {
      safe[key] = value
    } else if (typeof value === 'boolean') {
      safe[key] = value
    } else if (typeof value === 'string' && value.length <= 64 && !PII_VALUE_RE.test(value)) {
      safe[key] = value
    }
  }
  return safe
}
