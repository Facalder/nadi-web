'use client'

import { useState } from 'react'
import { ConfirmActionDialog } from '@/components/layout/state-views'
import { useAuthMeQuery } from '@/features/auth'
import { formatIdr } from '@/shared/format'
import { hasPermission } from '@/shared/permissions'
import { useDecideProposalMutation, useProposalsQuery } from '../hooks/use-approvals'
import type { ProposalItem } from '../types'
import { ApprovalsPageHeader } from './approvals-page-header'
import { ProposalListPanel } from './proposal-list-panel'
import { RejectProposalDialog } from './reject-proposal-dialog'

export function ApprovalsView() {
  const permissions = useAuthMeQuery(true).data?.activeWorkspace?.effectivePermissions ?? []
  const [approveTarget, setApproveTarget] = useState<ProposalItem | null>(null)
  const [rejectTarget, setRejectTarget] = useState<ProposalItem | null>(null)
  const pendingQuery = useProposalsQuery({ status: 'pending_approval', limit: 30 })
  const decideMutation = useDecideProposalMutation()

  return (
    <div className="flex flex-col gap-5">
      <ApprovalsPageHeader
        title="Perlu Izin"
        description="Semua saran penting hanya berjalan setelah kamu tekan Setujui."
      />
      <ProposalListPanel
        query={pendingQuery}
        emptyTitle="Tidak ada yang menunggu izin"
        emptyDescription="Usulan pesanan stok, promo, atau perubahan harga akan tampil di sini."
        cardProps={{
          canApproveDraft: hasPermission(permissions, 'ai:approve_draft'),
          canApproveCritical: hasPermission(permissions, 'ai:approve_critical'),
          pending: decideMutation.isPending,
          onApprove: setApproveTarget,
          onReject: setRejectTarget
        }}
      />
      <ConfirmActionDialog
        open={Boolean(approveTarget)}
        onOpenChange={(open) => {
          if (!open) setApproveTarget(null)
        }}
        title="Setujui dan jalankan saran ini?"
        description={
          approveTarget
            ? `${approveTarget.title}${approveTarget.estimatedImpactIdr > 0 ? ` (${formatIdr(approveTarget.estimatedImpactIdr)})` : ''}. Perubahan akan langsung dicatat ke tokomu.`
            : ''
        }
        confirmLabel="Ya, Setujui"
        pending={decideMutation.isPending}
        onConfirm={() => {
          if (!approveTarget) return
          decideMutation.mutate(
            { proposalId: approveTarget.id, decision: 'approve' },
            { onSuccess: () => setApproveTarget(null) }
          )
        }}
      />
      <RejectProposalDialog
        open={Boolean(rejectTarget)}
        pending={decideMutation.isPending}
        onOpenChange={(open) => {
          if (!open) setRejectTarget(null)
        }}
        onSubmitReason={async (decisionNote) => {
          if (!rejectTarget) return
          await decideMutation.mutateAsync({
            proposalId: rejectTarget.id,
            decision: 'reject',
            decisionNote
          })
        }}
      />
    </div>
  )
}
