import 'server-only'
import { ServiceUnavailableError } from '@/server/api/errors'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import { getServerEnv } from '@/server/env'
import { getLogger } from '@/server/logging/logger'
import { recordSystemErrorSafe } from '@/server/modules/platform/platform-telemetry.service'

export type EmailMessage = {
  to: string
  subject: string
  html: string
  text: string
}

export type OutboxEmailRecord = EmailMessage & {
  sentAt: string
}

export const RESEND_API_URL = 'https://api.resend.com/emails'
const MAX_TEST_OUTBOX_ITEMS = 50
const testEmailOutbox: OutboxEmailRecord[] = []

export function getTestEmailOutbox(): readonly OutboxEmailRecord[] {
  return testEmailOutbox
}

export function pushTestEmailOutbox(message: EmailMessage): void {
  if (testEmailOutbox.length >= MAX_TEST_OUTBOX_ITEMS) {
    testEmailOutbox.shift()
  }
  testEmailOutbox.push({ ...message, sentAt: new Date().toISOString() })
}

export function clearTestEmailOutbox(): void {
  testEmailOutbox.length = 0
}

export async function readResendErrorDetail(
  response: Response
): Promise<{ errorName?: string; errorMessage?: string }> {
  try {
    const payload = (await response.json()) as { name?: unknown; message?: unknown }
    return {
      ...(typeof payload.name === 'string' ? { errorName: payload.name } : {}),
      ...(typeof payload.message === 'string' ? { errorMessage: payload.message } : {})
    }
  } catch {
    return {}
  }
}

export async function sendEmailWithResend(
  message: EmailMessage,
  bindings?: RuntimeBindings
): Promise<void> {
  const env = getServerEnv(bindings)
  const apiKey = env.RESEND_API_KEY.trim()

  if (env.NODE_ENV === 'test' && apiKey.length === 0) {
    pushTestEmailOutbox(message)
    return
  }

  if (apiKey.length === 0) {
    throw new ServiceUnavailableError('RESEND_API_KEY belum dikonfigurasi untuk mengirim email')
  }

  let response: Response
  try {
    response = await fetch(RESEND_API_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: env.EMAIL_FROM,
        to: [message.to],
        subject: message.subject,
        html: message.html,
        text: message.text
      }),
      signal: AbortSignal.timeout(env.EMAIL_SEND_TIMEOUT_MS)
    })
  } catch (error) {
    getLogger().error({ err: error }, 'Gagal menghubungi layanan email Resend')
    if (bindings) {
      await recordSystemErrorSafe(bindings, {
        source: 'email_resend',
        code: 'RESEND_NETWORK_ERROR',
        statusCode: 503,
        routePattern: '/mail/resend',
        method: 'POST'
      })
    }
    throw new ServiceUnavailableError('Gagal mengirim email verifikasi atau pemulihan akun')
  }

  if (!response.ok) {
    const detail = await readResendErrorDetail(response)
    getLogger().error({ status: response.status, ...detail }, 'Gagal mengirim email lewat Resend')
    if (bindings) {
      await recordSystemErrorSafe(bindings, {
        source: 'email_resend',
        code: detail.errorName || `RESEND_HTTP_${response.status}`,
        statusCode: response.status,
        routePattern: '/mail/resend',
        method: 'POST'
      })
    }
    throw new ServiceUnavailableError('Gagal mengirim email verifikasi atau pemulihan akun')
  }
}
