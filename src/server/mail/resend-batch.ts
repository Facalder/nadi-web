import 'server-only'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import { getServerEnv } from '@/server/env'
import { getLogger } from '@/server/logging/logger'
import { recordSystemErrorSafe } from '@/server/modules/platform/platform-telemetry.service'
import {
  pushTestEmailOutbox,
  readResendErrorDetail,
  RESEND_API_URL,
  type EmailMessage
} from './resend'

export const RESEND_BATCH_LIMIT = 100

export type EmailBatchOutcome =
  | { status: 'accepted' }
  | { status: 'rejected' | 'deferred' | 'unknown'; code: string }

function classifyFailure(httpStatus: number, code: string): EmailBatchOutcome {
  if (httpStatus === 409 && code === 'invalid_idempotent_request') return { status: 'accepted' }
  if (httpStatus === 409 || httpStatus >= 500) return { status: 'unknown', code }
  if (httpStatus === 400 || httpStatus === 422) return { status: 'rejected', code }
  return { status: 'deferred', code }
}

export async function sendEmailBatchWithResend(
  messages: readonly EmailMessage[],
  idempotencyKey: string,
  bindings: RuntimeBindings
): Promise<EmailBatchOutcome> {
  const env = getServerEnv(bindings)
  const apiKey = env.RESEND_API_KEY.trim()
  if (env.NODE_ENV === 'test' && apiKey.length === 0) {
    for (const message of messages) pushTestEmailOutbox(message)
    return { status: 'accepted' }
  }
  if (apiKey.length === 0) {
    return { status: 'deferred', code: 'RESEND_API_KEY_MISSING' }
  }

  let outcome: EmailBatchOutcome
  let httpStatus = 503
  try {
    const response = await fetch(`${RESEND_API_URL}/batch`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': idempotencyKey
      },
      body: JSON.stringify(
        messages.map((message) => ({
          from: env.EMAIL_FROM,
          to: [message.to],
          subject: message.subject,
          html: message.html,
          text: message.text
        }))
      ),
      signal: AbortSignal.timeout(env.EMAIL_SEND_TIMEOUT_MS)
    })
    if (response.ok) return { status: 'accepted' }
    httpStatus = response.status
    const detail = await readResendErrorDetail(response)
    outcome = classifyFailure(response.status, detail.errorName || `RESEND_HTTP_${response.status}`)
  } catch (error) {
    getLogger().error({ err: error }, 'Gagal menghubungi Resend untuk kiriman massal')
    outcome = { status: 'unknown', code: 'RESEND_NETWORK_ERROR' }
  }

  if (outcome.status !== 'accepted') {
    getLogger().warn(
      { status: httpStatus, outcome: outcome.status, code: outcome.code, size: messages.length },
      'Kiriman email massal belum berhasil'
    )
    await recordSystemErrorSafe(bindings, {
      source: 'email_resend',
      code: outcome.code,
      statusCode: httpStatus,
      routePattern: '/mail/resend/batch',
      method: 'POST'
    })
  }
  return outcome
}
