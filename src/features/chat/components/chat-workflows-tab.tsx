'use client'

import { useEffect, useState } from 'react'
import { PlusIcon } from '@phosphor-icons/react'
import {
  ConfirmActionDialog,
  DataEmptyState,
  DataErrorState,
  DataLoadingState
} from '@/components/layout/state-views'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { readDraftJson, writeDraftJson } from '@/lib/draft-storage'
import { WORKFLOW_TRIGGER_LABELS } from '@/shared/chat-schemas'
import { hasPermission, type Permission } from '@/shared/permissions'
import { useChatWorkflowsQuery, useWorkflowMutations } from '../hooks/use-chat'
import type { ChatWorkflow, CreateWorkflowPayload } from '../types'
import { WorkflowCard } from './chat-workflow-card'
import { NewWorkflowCard } from './chat-workflow-form'

const QUICK_PRESETS: readonly CreateWorkflowPayload[] = [
  {
    name: 'Cek stok tiap pagi',
    description: 'Ingatkan menu dan bahan yang hampir habis sebelum buka toko.',
    triggerType: 'daily_morning',
    actionType: 'stock_check'
  },
  {
    name: 'Ringkas omzet tiap sore',
    description: 'Rekap penjualan harian setiap pukul 17.00.',
    triggerType: 'daily_evening',
    actionType: 'sales_recap'
  },
  {
    name: 'Pantau arus kas mingguan',
    description: 'Ringkas total pengeluaran mingguan setiap Jumat sore.',
    triggerType: 'weekly_friday',
    actionType: 'cashflow_recap'
  }
]

function QuickWorkflowPresets({
  presets,
  pending,
  onCreate
}: {
  presets: readonly CreateWorkflowPayload[]
  pending: boolean
  onCreate: (preset: CreateWorkflowPayload) => void
}) {
  if (presets.length === 0) return null
  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-medium text-muted-foreground">Saran cepat</span>
      {presets.map((preset) => (
        <Button
          key={preset.name}
          type="button"
          variant="outline"
          disabled={pending}
          onClick={() => onCreate(preset)}
          className="h-auto w-full justify-start gap-2.5 px-3 py-2.5 text-left whitespace-normal"
        >
          <PlusIcon weight="duotone" aria-hidden="true" className="shrink-0" />
          <span className="flex min-w-0 flex-col">
            <span className="text-sm font-medium text-foreground">{preset.name}</span>
            <span className="text-xs font-normal text-muted-foreground">
              {WORKFLOW_TRIGGER_LABELS[preset.triggerType]}
            </span>
          </span>
        </Button>
      ))}
    </div>
  )
}

function toDuplicatePayload(wf: ChatWorkflow): CreateWorkflowPayload {
  return {
    name: `Salinan ${wf.name}`.slice(0, 80),
    description: wf.description,
    triggerType: wf.triggerType,
    actionType: wf.actionType,
    condition: wf.condition,
    actionConfig: wf.actionConfig
  }
}

function WorkflowsEmptyBlock({
  canManage,
  onCreateClick
}: {
  canManage: boolean
  onCreateClick: () => void
}) {
  return (
    <DataEmptyState
      title="Belum ada pengingat otomatis"
      description="Pilih saran cepat di bawah atau buat jadwal sendiri agar asisten memantau toko rutin."
      action={
        canManage ? (
          <Button type="button" onClick={onCreateClick}>
            <PlusIcon weight="duotone" data-icon="inline-start" aria-hidden="true" />
            <span>Buat Pengingat Sendiri</span>
          </Button>
        ) : undefined
      }
    />
  )
}

export function ChatWorkflowsTab({
  workspaceId,
  permissions
}: {
  workspaceId?: string
  permissions: readonly Permission[]
}) {
  const canRead = hasPermission(permissions, 'ai:read')
  const canManage = hasPermission(permissions, 'ai:approve_draft')
  const query = useChatWorkflowsQuery(canRead)
  const mutations = useWorkflowMutations()
  const formOpenKey = `chat:wf-open:${workspaceId ?? 'default'}`
  const [showForm, setShowForm] = useState(() => readDraftJson<boolean>(formOpenKey, false))
  const [editing, setEditing] = useState<ChatWorkflow | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<ChatWorkflow | null>(null)
  const workflows = query.data ?? []
  const activeCount = workflows.filter((wf) => wf.isActive).length
  const remainingPresets = QUICK_PRESETS.filter(
    (p) =>
      !workflows.some((wf) => wf.triggerType === p.triggerType && wf.actionType === p.actionType)
  )
  const busy =
    mutations.toggle.isPending || mutations.runNow.isPending || mutations.update.isPending

  useEffect(() => {
    writeDraftJson(formOpenKey, showForm)
  }, [formOpenKey, showForm])

  if (canManage && (showForm || Boolean(editing))) {
    return (
      <NewWorkflowCard
        key={editing?.id ?? 'new'}
        workspaceId={workspaceId}
        editing={editing}
        pending={mutations.create.isPending || mutations.update.isPending}
        onSave={(payload) =>
          editing
            ? mutations.update.mutateAsync({ id: editing.id, payload })
            : mutations.create.mutateAsync(payload)
        }
        onCancel={() => {
          setShowForm(false)
          setEditing(null)
        }}
      />
    )
  }

  return (
    <ScrollArea className="min-h-0 flex-1 overflow-hidden">
      <div className="flex flex-col gap-3.5 p-4">
        {query.isPending ? (
          <DataLoadingState rows={3} />
        ) : query.isError ? (
          <DataErrorState onRetry={() => void query.refetch()} />
        ) : workflows.length === 0 ? (
          <WorkflowsEmptyBlock canManage={canManage} onCreateClick={() => setShowForm(true)} />
        ) : (
          <>
            {canManage && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  {activeCount} dari {workflows.length} aktif
                </span>
                <Button type="button" variant="outline" onClick={() => setShowForm(true)}>
                  <PlusIcon weight="duotone" data-icon="inline-start" aria-hidden="true" />
                  <span>Buat Pengingat</span>
                </Button>
              </div>
            )}
            <div className="flex flex-col gap-2.5">
              {workflows.map((wf) => (
                <WorkflowCard
                  key={wf.id}
                  wf={wf}
                  canManage={canManage}
                  busy={busy}
                  onToggle={(isActive) => mutations.toggle.mutate({ id: wf.id, isActive })}
                  onRunNow={() => mutations.runNow.mutate(wf.id)}
                  onEdit={() => {
                    setShowForm(false)
                    setEditing(wf)
                  }}
                  onDuplicate={() => mutations.create.mutate(toDuplicatePayload(wf))}
                  onDelete={() => setDeleteTarget(wf)}
                />
              ))}
            </div>
          </>
        )}

        {canManage && !query.isPending && !query.isError && (
          <QuickWorkflowPresets
            presets={remainingPresets}
            pending={mutations.create.isPending}
            onCreate={(preset) => mutations.create.mutate(preset)}
          />
        )}

        <ConfirmActionDialog
          open={Boolean(deleteTarget)}
          onOpenChange={(open) => {
            if (!open) setDeleteTarget(null)
          }}
          title="Hapus pengingat ini?"
          description={
            deleteTarget ? `"${deleteTarget.name}" akan dipindahkan ke Tempat Sampah.` : ''
          }
          confirmLabel="Pindahkan ke Sampah"
          destructive
          pending={mutations.remove.isPending}
          onConfirm={() => {
            if (!deleteTarget) return
            mutations.remove.mutate(deleteTarget.id, { onSuccess: () => setDeleteTarget(null) })
          }}
        />
      </div>
    </ScrollArea>
  )
}
