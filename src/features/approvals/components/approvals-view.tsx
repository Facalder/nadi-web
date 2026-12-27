'use client'

import { useState } from 'react'
import { ConfirmActionDialog } from '@/components/layout/state-views'
import { useAuthMeQuery } from '@/features/auth'
import type { AiActionType } from '@/shared/enums'
import { formatIdr } from '@/shared/format'
import { hasPermission } from '@/shared/permissions'
import {
  useDecideProposalMutation,
  useInsightsQuery,
  useProposalsQuery
} from '../hooks/use-approvals'
import type { ProposalItem } from '../types'
import { ApprovalsPageHeader } from './approvals-page-header'
import { EditProposalDialog } from './edit-proposal-dialog'
import { LatestInsightAlert } from './latest-insight-alert'
import { ProposalListPanel } from './proposal-list-panel'
import { RejectProposalDialog } from './reject-proposal-dialog'

const ORDER_NOTE = 'Belanja dicatat di Belanja Stok. Kirim ke pemasok lewat WhatsApp dari sana.'
const MESSAGE_NOTE = 'Pesan disimpan di Pesan Pelanggan. Kamu yang mengirimnya.'
const STARTER_NOTE =
  'Menu, bahan baku, resep, dan pemasok yang dipilih langsung ditambahkan ke tokomu dan bisa diubah kapan saja.'

const NEXT_STEP: Partial<Record<AiActionType, string>> = {
  po_issue: ORDER_NOTE,
  po_draft: ORDER_NOTE,
  customer_followup_draft: MESSAGE_NOTE,
  customer_blast_simulate: MESSAGE_NOTE,
  starter_data_seed: STARTER_NOTE
}

function describeApproval(target: ProposalItem): string {
  const total = target.estimatedImpactIdr > 0 ? ` (${formatIdr(target.estimatedImpactIdr)})` : ''
  const next = NEXT_STEP[target.actionType] ?? 'Perubahan langsung berlaku di tokomu.'
  return `${target.title}${total}. ${next}`
}

export function ApprovalsView() {
  const permissions = useAuthMeQuery(true).data?.activeWorkspace?.effectivePermissions ?? []
  const [approveTarget, setApproveTarget] = useState<ProposalItem | null>(null)
  const [editTarget, setEditTarget] = useState<ProposalItem | null>(null)
  const [rejectTarget, setRejectTarget] = useState<ProposalItem | null>(null)
  const pendingQuery = useProposalsQuery({ status: 'pending_approval', limit: 30 })
  const unreadInsightsQuery = useInsightsQuery({ unacknowledgedOnly: true, limit: 5 })
  const decideMutation = useDecideProposalMutation()
  const unreadInsights = unreadInsightsQuery.data?.items ?? []
  const latestInsight = unreadInsights[0] ?? null

  const approve = (proposalId: string, modifiedPayload?: Record<string, unknown>) =>
    decideMutation.mutate(
      { proposalId, decision: 'approve', modifiedPayload },
      {
        onSuccess: () => {
          setApproveTarget(null)
          setEditTarget(null)
        }
      }
    )

  return (
    <div className="flex flex-col gap-5">
      <ApprovalsPageHeader
        title="Perlu Keputusan"
        description="Yang ada di sini belum berjalan. Setujui, ubah dulu, atau tolak."
      />
      {latestInsight && (
        <LatestInsightAlert
          insight={latestInsight}
          extraUnreadCount={Math.max(0, unreadInsights.length - 1)}
        />
      )}
      <ProposalListPanel
        query={pendingQuery}
        emptyTitle="Tidak ada yang menunggu keputusan"
        emptyDescription="Belanja stok, perubahan harga, promo, dan pesan pelanggan dari asisten muncul di sini."
        cardProps={{
          canDecide: hasPermission(permissions, 'ai:approve_critical'),
          canEscalate:
            hasPermission(permissions, 'ai:approve_critical') &&
            !hasPermission(permissions, 'ai:governance'),
          pending: decideMutation.isPending,
          onApprove: setApproveTarget,
          onEdit: setEditTarget,
          onReject: setRejectTarget,
          onEscalate: (item) =>
            decideMutation.mutate({
              proposalId: item.id,
              decision: 'escalate',
              decisionNote: 'Diajukan oleh manajer untuk persetujuan pemilik'
            })
        }}
      />
      <ConfirmActionDialog
        open={Boolean(approveTarget)}
        onOpenChange={(open) => {
          if (!open) setApproveTarget(null)
        }}
        title="Setujui saran ini?"
        description={approveTarget ? describeApproval(approveTarget) : ''}
        confirmLabel="Ya, Setujui"
        pending={decideMutation.isPending}
        onConfirm={() => {
          if (approveTarget) approve(approveTarget.id)
        }}
      />
      <EditProposalDialog
        target={editTarget}
        pending={decideMutation.isPending}
        onClose={() => setEditTarget(null)}
        onSave={(modifiedPayload) => {
          if (editTarget) approve(editTarget.id, modifiedPayload)
        }}
      />
      <RejectProposalDialog
        open={Boolean(rejectTarget)}
        pending={decideMutation.isPending}
        onOpenChange={(open) => {
          if (!open) setRejectTarget(null)
        }}
        onSubmitReason={async (decisionReason, decisionNote) => {
          if (!rejectTarget) return
          await decideMutation.mutateAsync({
            proposalId: rejectTarget.id,
            decision: 'reject',
            decisionReason,
            decisionNote
          })
        }}
      />
    </div>
  )
}
