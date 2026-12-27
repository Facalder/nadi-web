export type FindingSeverity = 'critical' | 'warning' | 'info'

export type FindingAutoRestockStatus = 'ready' | 'needs_approval' | 'disabled' | 'no_supplier'

export type FindingAutoRestockDto = {
  status: FindingAutoRestockStatus
  summary: string
  showSettingsLink?: boolean
}

export type StoreFindingDto = {
  id: string
  severity: FindingSeverity
  title: string
  detail: string
  actionLabel: string | null
  href: string | null
  autoRestock?: FindingAutoRestockDto
}

export type ProposeFindingResultDto = {
  proposed: true
  executed: boolean
}

export type SupplierScoreDto = {
  supplierId: string
  name: string
  score: number
  reasons: string[]
}

export type CustomerSegment = 'Setia' | 'Baru' | 'Mulai jarang' | 'Lama tidak datang' | 'Biasa'

export type CustomerScoreDto = {
  customerId: string
  name: string
  segment: CustomerSegment
  daysSinceVisit: number
  visits: number
  spentIdr: number
  findingId: string | null
}

export type ScreeningDto = {
  healthScore: number
  findings: StoreFindingDto[]
  suppliers: SupplierScoreDto[]
  customers: CustomerScoreDto[]
}
