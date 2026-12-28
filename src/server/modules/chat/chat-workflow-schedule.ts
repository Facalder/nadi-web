import 'server-only'
import type { ChatWorkflowTriggerValue, WorkflowConditionConfig } from '@/shared/chat-schemas'

export function getLocalClock(
  now: Date,
  timezone: string
): { hour: number; minute: number; day: number } {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone || 'Asia/Jakarta',
    hour12: false,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit'
  })
  const parts = formatter.formatToParts(now)
  const dayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6
  }
  const weekday = parts.find((p) => p.type === 'weekday')?.value ?? 'Mon'
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0') % 24
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0')
  return { hour, minute, day: dayMap[weekday] ?? 1 }
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return (h ?? 0) * 60 + (m ?? 0)
}

export function isWithinQuietHours(
  clock: { hour: number; minute: number },
  start?: string,
  end?: string
): boolean {
  if (!start || !end) return false
  const nowMin = clock.hour * 60 + clock.minute
  const startMin = toMinutes(start)
  const endMin = toMinutes(end)
  if (startMin === endMin) return false
  return startMin < endMin
    ? nowMin >= startMin && nowMin < endMin
    : nowMin >= startMin || nowMin < endMin
}

export function isWorkflowDue(params: {
  triggerType: ChatWorkflowTriggerValue
  condition: WorkflowConditionConfig
  lastRunAt: Date | null
  timezone: string
  now: Date
}): boolean {
  const clock = getLocalClock(params.now, params.timezone)
  if (isWithinQuietHours(clock, params.condition.quietHoursStart, params.condition.quietHoursEnd)) {
    return false
  }
  const cooldownHours =
    params.triggerType === 'interval'
      ? (params.condition.intervalHours ?? 6)
      : (params.condition.cooldownHours ?? 6)
  if (params.lastRunAt) {
    const elapsedMs = params.now.getTime() - params.lastRunAt.getTime()
    if (elapsedMs < cooldownHours * 3_600_000) return false
  }
  if (params.triggerType === 'interval') return true
  if (params.triggerType === 'daily_morning') return clock.hour === 8
  if (params.triggerType === 'daily_evening') return clock.hour === 17
  if (params.triggerType === 'weekly_friday') return clock.day === 5 && clock.hour === 16
  if (params.triggerType === 'custom_schedule') {
    const days = params.condition.daysOfWeek
    if (days && days.length > 0 && !days.includes(clock.day)) return false
    const elapsed =
      clock.hour * 60 + clock.minute - toMinutes(params.condition.scheduleTime ?? '08:00')
    return elapsed >= 0 && elapsed < 60
  }
  return false
}
