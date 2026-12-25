'use client'

import { useAuthMeQuery } from '@/features/auth'
import { hasPermission } from '@/shared/permissions'
import {
  useDismissProposalMutation,
  usePromoteProposalMutation,
  useProposalsQuery
} from '../hooks/use-approvals'
import { ApprovalsPageHeader } from './approvals-page-header'
import { ProposalListPanel } from './proposal-list-panel'

export function SuggestionsView() {
  const permissions = useAuthMeQuery(true).data?.activeWorkspace?.effectivePermissions ?? []
  const draftQuery = useProposalsQuery({ status: 'draft', limit: 30 })
  const promoteMutation = usePromoteProposalMutation()
  const dismissMutation = useDismissProposalMutation()

  return (
    <div className="flex flex-col gap-5">
      <ApprovalsPageHeader
        title="Saran Ringan"
        description="Ide dari asisten. Ajukan yang ingin kamu kerjakan, lewati sisanya."
      />
      <ProposalListPanel
        query={draftQuery}
        emptyTitle="Belum ada saran ringan"
        emptyDescription="Tekan Cek Kondisi Toko di kanan atas untuk mencari peluang. Di HP, tombolnya ada di menu titik tiga."
        cardProps={{
          canApproveDraft: hasPermission(permissions, 'ai:approve_draft'),
          canApproveCritical: hasPermission(permissions, 'ai:approve_critical'),
          pending: promoteMutation.isPending || dismissMutation.isPending,
          onPromote: (target) => promoteMutation.mutate(target.id),
          onDismiss: (target) => dismissMutation.mutate({ proposalId: target.id })
        }}
      />
    </div>
  )
}
