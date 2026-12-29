import {
  BrowserIcon,
  ChartLineUpIcon,
  ClockCountdownIcon,
  ClockIcon,
  EnvelopeSimpleIcon,
  FileXIcon,
  HardDrivesIcon,
  HourglassIcon,
  PackageIcon,
  ReceiptXIcon,
  RobotIcon,
  TrendDownIcon
} from '@phosphor-icons/react'
import type { TableStatusTone } from '@/components/layout/owner-table-cells'
import type { IncidentKind, IncidentSeverity } from '@/shared/monitoring-schemas'

export const INCIDENT_ICONS: Record<IncidentKind, typeof ClockIcon> = {
  store_no_menu: PackageIcon,
  store_high_void: ReceiptXIcon,
  store_sales_stopped: TrendDownIcon,
  store_ai_failing: RobotIcon,
  store_import_failing: FileXIcon,
  system_cron_failed: ClockIcon,
  system_cron_gap: ClockCountdownIcon,
  system_api_errors: HardDrivesIcon,
  system_client_errors: BrowserIcon,
  system_email_failing: EnvelopeSimpleIcon,
  system_ai_failing: RobotIcon,
  system_token_spike: ChartLineUpIcon,
  system_scan_backlog: HourglassIcon
}

export const SEVERITY_TONES: Record<IncidentSeverity, TableStatusTone> = {
  critical: 'danger',
  warning: 'warn',
  info: 'muted'
}

export const SEVERITY_ICON_CLASSES: Record<IncidentSeverity, string> = {
  critical: 'bg-destructive/10 text-destructive',
  warning: 'bg-amber-500/10 text-amber-700 dark:text-amber-300',
  info: 'bg-muted text-muted-foreground'
}
