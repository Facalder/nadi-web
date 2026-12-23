import type { BusinessType, WorkspaceRole } from '@/shared/enums'

export type DataSetupMode = 'empty' | 'import_csv' | 'pos_first'

export type InvitableRole = Exclude<WorkspaceRole, 'owner'>

export type TeamInvite = {
  email: string
  role: InvitableRole
}

export type OnboardingDraft = {
  workspaceName: string
  businessType: BusinessType
  timezone: string
  dataSetup: DataSetupMode
  invites: TeamInvite[]
}
