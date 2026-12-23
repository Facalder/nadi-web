import { apiClient, unwrapApiResponse } from '@/lib/axios'
import type { ApiResponse } from '@/shared/api-contract'
import { API_ROUTES } from '@/shared/routes'
import type {
  AuthMeDto,
  ChangeFirstPasswordInput,
  RequestPasswordResetInput,
  ResetPasswordInput,
  SendVerificationOtpInput,
  SignInEmailInput,
  SignUpEmailInput,
  VerifyEmailOtpInput,
  VerifyEmailOtpResult,
  WorkspaceAccessContextDto
} from '../types'

const AUTH_BASE = API_ROUTES.AUTH

export async function fetchAuthMe(signal?: AbortSignal): Promise<AuthMeDto> {
  const response = await apiClient.get<ApiResponse<AuthMeDto>>(`${AUTH_BASE}/me`, { signal })
  return unwrapApiResponse(response)
}

export async function signInWithEmail(input: SignInEmailInput): Promise<{ token?: string | null }> {
  const response = await apiClient.post<{ token?: string | null }>(`${AUTH_BASE}/sign-in/email`, {
    email: input.email.trim(),
    password: input.password
  })
  return response.data
}

export async function signUpWithEmail(input: SignUpEmailInput): Promise<{ token: string | null }> {
  const response = await apiClient.post<{ token: string | null }>(`${AUTH_BASE}/sign-up/email`, {
    name: input.name.trim(),
    email: input.email.trim(),
    password: input.password,
    ...(input.callbackURL ? { callbackURL: input.callbackURL } : {})
  })
  return response.data
}

export async function signOutSession(): Promise<void> {
  await apiClient.post(`${AUTH_BASE}/sign-out`, {})
}

export async function sendVerificationOtp(
  input: SendVerificationOtpInput
): Promise<{ success?: boolean }> {
  const response = await apiClient.post<{ success?: boolean }>(
    `${AUTH_BASE}/email-otp/send-verification-otp`,
    {
      email: input.email.trim(),
      type: input.type
    }
  )
  return response.data
}

export async function verifyEmailWithOtp(
  input: VerifyEmailOtpInput
): Promise<VerifyEmailOtpResult> {
  const response = await apiClient.post<VerifyEmailOtpResult>(
    `${AUTH_BASE}/email-otp/verify-email`,
    {
      email: input.email.trim(),
      otp: input.otp
    }
  )
  return response.data
}

export async function requestPasswordReset(
  input: RequestPasswordResetInput
): Promise<{ status?: boolean; message?: string }> {
  const response = await apiClient.post<{ status?: boolean; message?: string }>(
    `${AUTH_BASE}/request-password-reset`,
    {
      email: input.email.trim(),
      redirectTo: input.redirectTo
    }
  )
  return response.data
}

export async function resetPasswordWithToken(
  input: ResetPasswordInput
): Promise<{ status?: boolean }> {
  const response = await apiClient.post<{ status?: boolean }>(`${AUTH_BASE}/reset-password`, input)
  return response.data
}

export async function changeFirstPassword(
  input: ChangeFirstPasswordInput
): Promise<{ updated: true }> {
  const response = await apiClient.post<ApiResponse<{ updated: true }>>(
    `${AUTH_BASE}/first-password`,
    input
  )
  return unwrapApiResponse(response)
}

export async function switchActiveWorkspace(
  workspaceId: string
): Promise<WorkspaceAccessContextDto> {
  const response = await apiClient.post<ApiResponse<WorkspaceAccessContextDto>>(
    `${AUTH_BASE}/active-workspace`,
    { workspaceId }
  )
  return unwrapApiResponse(response)
}
