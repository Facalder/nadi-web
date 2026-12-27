export { AuthGuard } from './components/auth-guard'
export { LoadingGate } from './components/auth-guard-views'
export {
  authQueryKeys,
  useAuthMeQuery,
  useSignOutMutation,
  useSwitchWorkspaceMutation
} from './hooks/use-auth'
export type {
  AuthMeDto,
  AuthSessionDto,
  AuthUserDto,
  WorkspaceAccessContextDto,
  WorkspaceSummaryDto
} from './types'
