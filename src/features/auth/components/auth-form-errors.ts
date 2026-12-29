import { resolveWorkspaceLanding } from '@/components/layout/dashboard-nav'
import type { Permission } from '@/shared/permissions'
import { focusFirstInvalidField, getFirstFieldError } from '@/lib/form-helpers'
import { ApiClientError, normalizeOperationalError } from '@/shared/api-error'
import { resolveSafeNextPath } from '@/shared/auth-schemas'
import { ROUTES } from '@/shared/routes'
import type { AuthNoticeState } from '@/features/auth/components/auth-notice-alert'

export { focusFirstInvalidField, getFirstFieldError }

const KNOWN_AUTH_MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: 'Email atau kata sandi belum sesuai. Periksa kembali lalu coba lagi.',
  USER_ALREADY_EXISTS: 'Alamat email ini sudah terdaftar. Silakan masuk atau gunakan email lain.',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:
    'Alamat email ini sudah terdaftar. Silakan masuk atau gunakan email lain.',
  INVALID_OTP: 'Kode 6 angka belum tepat. Cek kembali email terbaru kamu.',
  OTP_EXPIRED: 'Kode sudah kedaluwarsa. Tekan "Kirim ulang kode" untuk meminta kode baru.',
  TOO_MANY_ATTEMPTS:
    'Terlalu banyak percobaan kode yang salah. Minta kode baru sebelum mencoba lagi.',
  INVALID_TOKEN: 'Tautan atur ulang sudah tidak berlaku atau kedaluwarsa. Minta tautan baru.',
  TOO_MANY_REQUESTS:
    'Terlalu banyak percobaan dalam waktu singkat. Tunggu sebentar lalu coba lagi.',
  EMAIL_NOT_VERIFIED: 'Email belum diaktifkan. Verifikasi kode 6 angka terlebih dahulu.',
  USER_BANNED: 'Akun sedang diblokir sementara. Hubungi administrator Nadi Web.',
  ACCOUNT_DELETED: 'Akun ini sudah tidak aktif.',
  INVALID_CURRENT_PASSWORD: 'Kata sandi sementara belum sesuai.',
  SAME_PASSWORD_NOT_ALLOWED: 'Kata sandi baru harus berbeda dari kata sandi sementara.',
  PASSWORD_CHANGE_REQUIRED: 'Kamu wajib mengganti kata sandi sementara terlebih dahulu.'
}

export function extractServerErrorNotice(
  error: unknown,
  options?: { title?: string; fallbackMessage?: string }
): {
  notice: AuthNoticeState
  code: string
  status: number
  issues: Array<{ path: string; message: string }>
} {
  const clientError = error instanceof ApiClientError ? error : null
  const normalized = normalizeOperationalError(error)
  const code = clientError?.code ?? normalized.code
  const message = normalized.isServerError
    ? normalized.message
    : (KNOWN_AUTH_MESSAGES[code] ??
      normalized.message ??
      options?.fallbackMessage ??
      'Permintaan gagal diproses.')

  return {
    code,
    status: normalized.status,
    issues: normalized.issues ?? [],
    notice: {
      variant: 'destructive',
      title: options?.title ?? 'Permintaan belum berhasil',
      message
    }
  }
}

export function resolvePostAuthDestination(params: {
  mustChangePassword: boolean
  hasWorkspace: boolean
  role: 'super_admin' | 'user'
  provisionedBy?: string | null
  nextPath?: string
  workspace?: { roleSlug: string | null; permissions: readonly Permission[] }
}): string {
  if (params.mustChangePassword) {
    return ROUTES.CHANGE_PASSWORD
  }
  if (!params.hasWorkspace && params.role !== 'super_admin' && !params.provisionedBy) {
    return ROUTES.ONBOARDING
  }
  const { workspace, nextPath } = params
  if (workspace?.roleSlug) {
    return resolveWorkspaceLanding(workspace.roleSlug, workspace.permissions, nextPath)
  }
  if (params.nextPath) {
    return resolveSafeNextPath(params.nextPath, ROUTES.DASHBOARD)
  }
  return ROUTES.DASHBOARD
}
