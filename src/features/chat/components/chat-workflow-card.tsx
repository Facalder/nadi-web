'use client'

import {
  ClockIcon,
  CopyIcon,
  DotsThreeIcon,
  PencilSimpleIcon,
  PlayIcon,
  TrashIcon
} from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Switch } from '@/components/ui/switch'
import {
  WORKFLOW_ACTION_LABELS,
  WORKFLOW_DAY_LABELS,
  WORKFLOW_OUTPUT_CHANNEL_LABELS,
  WORKFLOW_TRIGGER_LABELS
} from '@/shared/chat-schemas'
import { formatDateTimeId } from '@/shared/format'
import { cn } from 'cn'
import type { ChatWorkflow } from '../types'

function formatScheduleLabel(wf: ChatWorkflow): string {
  if (wf.triggerType === 'interval') {
    return `Setiap ${wf.condition.intervalHours ?? 6} jam`
  }
  if (wf.triggerType !== 'custom_schedule') {
    return WORKFLOW_TRIGGER_LABELS[wf.triggerType]
  }
  const time = wf.condition.scheduleTime ?? '08:00'
  const days = (wf.condition.daysOfWeek ?? [])
    .map((d) => WORKFLOW_DAY_LABELS[d])
    .filter(Boolean)
    .join(', ')
  return days ? `${days} · ${time}` : `Setiap hari · ${time}`
}

function sanitizeDescription(raw: string | null | undefined): string | null {
  const trimmed = raw?.trim() ?? ''
  if (!trimmed || /^\[[A-Z_]+_MASKED\]$/.test(trimmed)) return null
  return trimmed
}

type WorkflowCardProps = {
  wf: ChatWorkflow
  canManage: boolean
  busy: boolean
  onToggle: (checked: boolean) => void
  onRunNow: () => void
  onEdit: () => void
  onDuplicate: () => void
  onDelete: () => void
}

function buildWorkflowMeta(wf: ChatWorkflow, showPrimary: boolean): string {
  const parts = [formatScheduleLabel(wf)]
  if (showPrimary) parts.push(WORKFLOW_ACTION_LABELS[wf.actionType])
  if (wf.actionConfig.secondaryActionType) {
    parts.push(WORKFLOW_ACTION_LABELS[wf.actionConfig.secondaryActionType])
  }
  return parts.join(' · ')
}

export function WorkflowCard({
  wf,
  canManage,
  busy,
  onToggle,
  onRunNow,
  onEdit,
  onDuplicate,
  onDelete
}: WorkflowCardProps) {
  const actionLabel = WORKFLOW_ACTION_LABELS[wf.actionType]
  const showAction = actionLabel.toLowerCase() !== wf.name.trim().toLowerCase()
  const description = sanitizeDescription(wf.description)
  const channelLabel =
    WORKFLOW_OUTPUT_CHANNEL_LABELS[wf.actionConfig.outputChannel ?? 'notification']

  return (
    <Card
      className={cn('gap-0 pb-0 transition-opacity duration-150', !wf.isActive && 'opacity-70')}
    >
      <CardContent className="flex flex-col gap-2 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            <span
              aria-hidden="true"
              className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-icon-primary"
            >
              <ClockIcon weight="duotone" className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="text-sm leading-snug font-semibold text-foreground">{wf.name}</p>
              <p className="text-xs text-muted-foreground">{buildWorkflowMeta(wf, showAction)}</p>
            </div>
          </div>
          {canManage && (
            <Switch
              aria-label={`Aktifkan ${wf.name}`}
              checked={wf.isActive}
              disabled={busy}
              onCheckedChange={(checked) => onToggle(Boolean(checked))}
            />
          )}
        </div>

        {description && (
          <p className="text-xs leading-relaxed text-muted-foreground">{description}</p>
        )}
        {wf.actionType === 'custom_prompt' && wf.actionConfig.customPrompt && (
          <p className="line-clamp-2 text-xs text-foreground/80">
            “{wf.actionConfig.customPrompt}”
          </p>
        )}
      </CardContent>

      <CardFooter className="justify-between gap-2 px-4 py-2.5">
        <span className="min-w-0 truncate text-xs text-muted-foreground">
          {!wf.isActive
            ? 'Sedang dijeda'
            : wf.lastRunAt
              ? `Terakhir jalan ${formatDateTimeId(wf.lastRunAt)}`
              : `Aktif · ${channelLabel}`}
        </span>
        {canManage && (
          <div className="flex shrink-0 items-center gap-1">
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              aria-label={`Jalankan ${wf.name} sekarang`}
              onClick={onRunNow}
            >
              <PlayIcon weight="duotone" data-icon="inline-start" aria-hidden="true" />
              <span>Jalankan</span>
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={busy}
                    aria-label={`Aksi lainnya untuk ${wf.name}`}
                  />
                }
              >
                <DotsThreeIcon weight="duotone" aria-hidden="true" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuGroup>
                  <DropdownMenuItem onClick={onEdit}>
                    <PencilSimpleIcon weight="duotone" aria-hidden="true" />
                    <span>Ubah</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={onDuplicate}>
                    <CopyIcon weight="duotone" aria-hidden="true" />
                    <span>Salin</span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onClick={onDelete}>
                    <TrashIcon weight="duotone" aria-hidden="true" />
                    <span>Hapus</span>
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </CardFooter>
    </Card>
  )
}
