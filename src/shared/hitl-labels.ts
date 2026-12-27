import type { ProposalDecisionReason } from './enums'

export const PROPOSAL_DECISION_REASON_LABELS: Record<ProposalDecisionReason, string> = {
  too_expensive: 'Terlalu mahal',
  bad_timing: 'Waktunya tidak tepat',
  wrong_quantity: 'Jumlah tidak sesuai',
  already_handled: 'Sudah ditangani',
  not_suitable: 'Tidak cocok',
  other: 'Lainnya'
}
