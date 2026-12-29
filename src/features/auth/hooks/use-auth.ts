'use client'

import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { clearAllUserDrafts } from '@/lib/draft-storage'
import { safeStorage } from '@/lib/safe-storage'
import { claimSessionOwner } from '@/lib/session-owner'
import {
  changeFirstPassword,
  fetchAuthMe,
  requestPasswordReset,
  resetPasswordWithToken,
  sendVerificationOtp,
  signInWithEmail,
  signOutSession,
  signUpWithEmail,
  switchActiveWorkspace,
  verifyEmailWithOtp
} from '../api/auth.api'
import type { AuthMeDto } from '../types'

export const authQueryKeys = {
  all: ['auth'] as const,
  me: () => [...authQueryKeys.all, 'me'] as const
}

const SUPPRESS_TOAST_META = { suppressGlobalErrorToast: true } as const

const SESSION_CHECK_INTERVAL_MS = 15_000

async function loadAuthMe(queryClient: QueryClient, signal: AbortSignal): Promise<AuthMeDto> {
  const previousUserId = queryClient.getQueryData<AuthMeDto>(authQueryKeys.me())?.user.id
  const me = await fetchAuthMe(signal)
  if (claimSessionOwner(previousUserId, me.user.id) === 'keep') return me
  window.location.reload()
  return new Promise<never>(() => {})
}

export function useAuthMeQuery(enabled = true, options: { watch?: boolean } = {}) {
  const queryClient = useQueryClient()
  return useQuery({
    queryKey: authQueryKeys.me(),
    queryFn: ({ signal }) => loadAuthMe(queryClient, signal),
    enabled,
    retry: false,
    refetchInterval: options.watch ? SESSION_CHECK_INTERVAL_MS : false,
    refetchOnWindowFocus: 'always',
    meta: SUPPRESS_TOAST_META
  })
}

export function useSignInMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: Parameters<typeof signInWithEmail>[0]) => {
      await signInWithEmail(input)
      queryClient.clear()
      return queryClient.fetchQuery({
        queryKey: authQueryKeys.me(),
        queryFn: ({ signal }) => loadAuthMe(queryClient, signal),
        staleTime: 0
      })
    },
    meta: SUPPRESS_TOAST_META
  })
}

export function useSignUpMutation() {
  return useMutation({
    mutationFn: signUpWithEmail,
    meta: SUPPRESS_TOAST_META
  })
}

export function useSignOutMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: signOutSession,
    onSuccess: () => {
      safeStorage.removeByPrefix('onboarding_draft', 'local')
      safeStorage.removeByPrefix('otp_cooldown:', 'session')
      safeStorage.remove('pending_verify_email', 'session')
      clearAllUserDrafts()
      queryClient.clear()
    }
  })
}

export function useSwitchWorkspaceMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: switchActiveWorkspace,
    meta: SUPPRESS_TOAST_META,
    onSuccess: async () => {
      await queryClient.cancelQueries({
        predicate: (query) => query.queryKey[0] !== authQueryKeys.all[0]
      })
      queryClient.removeQueries({
        predicate: (query) => query.queryKey[0] !== authQueryKeys.all[0]
      })
      await queryClient.invalidateQueries({ queryKey: authQueryKeys.all })
    }
  })
}

export function useSendVerificationOtpMutation() {
  return useMutation({
    mutationFn: sendVerificationOtp,
    meta: SUPPRESS_TOAST_META
  })
}

export function useVerifyEmailOtpMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: verifyEmailWithOtp,
    meta: SUPPRESS_TOAST_META,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: authQueryKeys.all })
    }
  })
}

export function useRequestPasswordResetMutation() {
  return useMutation({
    mutationFn: requestPasswordReset,
    meta: SUPPRESS_TOAST_META
  })
}

export function useResetPasswordMutation() {
  return useMutation({
    mutationFn: resetPasswordWithToken,
    meta: SUPPRESS_TOAST_META
  })
}

export function useFirstPasswordMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: changeFirstPassword,
    meta: SUPPRESS_TOAST_META,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: authQueryKeys.all })
    }
  })
}
