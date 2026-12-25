'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react'
import {
  LoadingGate,
  renderBlockedOrErrorGate,
  renderWorkspaceGate
} from '@/features/auth/components/auth-guard-views'
import {
  useAuthMeQuery,
  useSignOutMutation,
  useSwitchWorkspaceMutation
} from '@/features/auth/hooks/use-auth'
import type { AuthMeDto } from '@/features/auth/types'
import { ApiClientError } from '@/shared/api-error'
import { resolveSafeNextPath } from '@/shared/auth-schemas'
import { ROUTES } from '@/shared/routes'

type AuthGuardMode = 'require-onboarding' | 'require-workspace' | 'require-password-change'

function subscribeOnlineStatus(callback: () => void): () => void {
  window.addEventListener('online', callback)
  window.addEventListener('offline', callback)
  return () => {
    window.removeEventListener('online', callback)
    window.removeEventListener('offline', callback)
  }
}

export function resolveGuardRedirect(params: {
  mode: AuthGuardMode
  isUnauthorized: boolean
  me: AuthMeDto | undefined
  hasWorkspace: boolean
  isProvisionedWithoutWorkspace: boolean
}): string | null {
  if (params.isUnauthorized) return ROUTES.LOGIN
  const { me, mode, hasWorkspace, isProvisionedWithoutWorkspace } = params
  if (!me) return null
  if (mode === 'require-password-change' && !me.user.mustChangePassword) {
    return hasWorkspace || me.user.role === 'super_admin' || me.user.provisionedBy
      ? ROUTES.DASHBOARD
      : ROUTES.ONBOARDING
  }
  if (mode !== 'require-password-change' && me.user.mustChangePassword) {
    return ROUTES.CHANGE_PASSWORD
  }
  if (
    mode === 'require-onboarding' &&
    (me.user.role === 'super_admin' || isProvisionedWithoutWorkspace)
  ) {
    return ROUTES.DASHBOARD
  }
  if (
    mode === 'require-workspace' &&
    !hasWorkspace &&
    me.user.role !== 'super_admin' &&
    !isProvisionedWithoutWorkspace
  ) {
    return ROUTES.ONBOARDING
  }
  return null
}

function useAuthGuardEffects(params: {
  redirectTo: string | null
  isUnauthorized: boolean
  isRecoverableError: boolean
  needsAutoSwitch: boolean
  targetWorkspaceId?: string
  pathname: string
  refetch: () => Promise<unknown>
  switchWorkspace: (id: string) => void
  switchPending: boolean
}) {
  const router = useRouter()
  const autoSwitchedRef = useRef<string | null>(null)
  const { redirectTo, isUnauthorized, pathname, isRecoverableError, refetch } = params
  const { needsAutoSwitch, targetWorkspaceId, switchPending, switchWorkspace } = params

  useEffect(() => {
    if (!redirectTo) return
    if (isUnauthorized) {
      const safeNext = resolveSafeNextPath(`${pathname}${window.location.search}`, ROUTES.DASHBOARD)
      router.replace(`${ROUTES.LOGIN}?${new URLSearchParams({ next: safeNext }).toString()}`)
      return
    }
    router.replace(redirectTo)
  }, [isUnauthorized, pathname, redirectTo, router])

  useEffect(() => {
    if (!isRecoverableError) return
    const handleOnline = () => void refetch()
    window.addEventListener('online', handleOnline)
    return () => window.removeEventListener('online', handleOnline)
  }, [isRecoverableError, refetch])

  useEffect(() => {
    if (!needsAutoSwitch || switchPending || !targetWorkspaceId) return
    if (autoSwitchedRef.current === targetWorkspaceId) return
    autoSwitchedRef.current = targetWorkspaceId
    switchWorkspace(targetWorkspaceId)
  }, [needsAutoSwitch, switchPending, switchWorkspace, targetWorkspaceId])

  return () => {
    autoSwitchedRef.current = null
  }
}

export function AuthGuard({ mode, children }: { mode: AuthGuardMode; children: ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const isOnline = useSyncExternalStore(
    subscribeOnlineStatus,
    () => navigator.onLine,
    () => true
  )
  const meQuery = useAuthMeQuery(true)
  const switchMutation = useSwitchWorkspaceMutation()
  const signOutMutation = useSignOutMutation()
  const me = meQuery.data
  const errorObj = meQuery.error instanceof ApiClientError ? meQuery.error : null
  const isUnauthorized = meQuery.isError && errorObj?.status === 401
  const isBanned = meQuery.isError && errorObj?.code === 'USER_BANNED'
  const isRecoverableError = meQuery.isError && !isUnauthorized && !isBanned
  const hasWorkspace = Boolean(me?.activeWorkspace) || (me?.workspaces.length ?? 0) > 0
  const isProvisionedWithoutWorkspace = Boolean(
    me && !me.user.emailVerified && me.user.provisionedBy && !hasWorkspace
  )
  const needsAutoSwitch = Boolean(
    mode === 'require-workspace' && me && !me.activeWorkspace && me.workspaces.length > 0
  )
  const isWorkspaceSuspended = Boolean(
    mode === 'require-workspace' &&
    me?.activeWorkspace &&
    me.activeWorkspace.workspaceStatus !== 'active'
  )
  const redirectTo = resolveGuardRedirect({
    mode,
    isUnauthorized,
    me,
    hasWorkspace,
    isProvisionedWithoutWorkspace
  })
  const resetAutoSwitch = useAuthGuardEffects({
    redirectTo,
    isUnauthorized,
    isRecoverableError,
    needsAutoSwitch,
    targetWorkspaceId: me?.workspaces[0]?.workspaceId,
    pathname,
    refetch: () => meQuery.refetch(),
    switchWorkspace: (id) => switchMutation.mutate(id),
    switchPending: switchMutation.isPending
  })
  const handleSignOut = () => {
    void signOutMutation.mutateAsync().finally(() => {
      router.replace(ROUTES.LOGIN)
      router.refresh()
    })
  }
  const errorGate = renderBlockedOrErrorGate({
    isBanned,
    isRecoverableError,
    isOnline,
    isFetching: meQuery.isFetching,
    error: meQuery.error,
    onGoLogin: () => router.replace(ROUTES.LOGIN),
    onRetry: () => void meQuery.refetch(),
    onSignOut: handleSignOut
  })
  if (errorGate) return errorGate
  if (meQuery.isPending || redirectTo || !me) return <LoadingGate />
  return (
    renderWorkspaceGate({
      blockedProvisioned: mode === 'require-workspace' && isProvisionedWithoutWorkspace,
      suspended: isWorkspaceSuspended,
      needsAutoSwitch,
      switchError: switchMutation.error,
      hasSwitchError: switchMutation.isError,
      onRetrySwitch: () => {
        resetAutoSwitch()
        void meQuery.refetch()
      },
      onSignOut: handleSignOut
    }) ?? children
  )
}
