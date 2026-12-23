'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useForm } from '@tanstack/react-form'
import { Button } from '@/components/ui/button'
import {
  extractServerErrorNotice,
  getFirstFieldError
} from '@/features/auth/components/auth-form-errors'
import { AuthNoticeAlert, type AuthNoticeState } from '@/features/auth/components/auth-notice-alert'
import {
  NOOP_SUBSCRIBE,
  OTP_COOLDOWN_PREFIX,
  PENDING_VERIFY_EMAIL_KEY,
  readClipboardOtp,
  useCooldownTicker
} from '@/features/auth/components/verify-email-helpers'
import {
  EmailChangeDrawer,
  OtpCodeField,
  VerifyFooter,
  VerifyHeader
} from '@/features/auth/components/verify-email-parts'
import {
  useSendVerificationOtpMutation,
  useVerifyEmailOtpMutation
} from '@/features/auth/hooks/use-auth'
import { safeStorage } from '@/lib/safe-storage'
import { verifyOtpFormSchema } from '@/shared/auth-schemas'
import { ROUTES } from '@/shared/routes'

function buildMissingOtpNotice(initialEmail?: string, otpSent?: boolean): AuthNoticeState | null {
  const cleaned = initialEmail?.trim().toLowerCase()
  if (!cleaned || otpSent !== false) return null
  return {
    variant: 'warning',
    title: 'Akun dibuat, kode belum terkirim',
    message: `Tekan "Kirim ulang kode" untuk mengirim kode 6 angka ke ${cleaned}.`
  }
}

async function runVerifySubmit(params: {
  email: string
  otp: string
  verify: (input: { email: string; otp: string }) => Promise<{ token: string | null }>
  router: ReturnType<typeof useRouter>
  setNotice: (notice: AuthNoticeState | null) => void
}) {
  try {
    const result = await params.verify({ email: params.email, otp: params.otp })
    safeStorage.remove(PENDING_VERIFY_EMAIL_KEY, 'session')
    safeStorage.remove(`${OTP_COOLDOWN_PREFIX}${params.email}`, 'session')
    params.router.replace(result.token ? ROUTES.ONBOARDING : `${ROUTES.LOGIN}?verified=1`)
    if (result.token) params.router.refresh()
  } catch (error) {
    params.setNotice(
      extractServerErrorNotice(error, { title: 'Kode belum dapat diverifikasi' }).notice
    )
  }
}

function useVerifyEmailController(initialEmail?: string, otpSent?: boolean) {
  const router = useRouter()
  const editButtonRef = useRef<HTMLButtonElement>(null)
  const emailInputRef = useRef<HTMLInputElement>(null)
  const otpInputRef = useRef<HTMLInputElement>(null)
  const lastAutoSubmittedRef = useRef<string | null>(null)
  const verifyMutation = useVerifyEmailOtpMutation()
  const resendMutation = useSendVerificationOtpMutation()
  const storedPendingEmail = useSyncExternalStore(
    NOOP_SUBSCRIBE,
    () => safeStorage.get(PENDING_VERIFY_EMAIL_KEY, 'session') ?? '',
    () => ''
  )
  const [customEmail, setCustomEmail] = useState('')
  const [editingEmail, setEditingEmail] = useState(false)
  const [clipboardError, setClipboardError] = useState<string | undefined>()
  const activeEmail = (customEmail || initialEmail?.trim() || storedPendingEmail).toLowerCase()
  const [notice, setNotice] = useState<AuthNoticeState | null>(() =>
    buildMissingOtpNotice(initialEmail, otpSent)
  )
  const { cooldown, startCooldown } = useCooldownTicker(activeEmail)

  const form = useForm({
    defaultValues: { email: activeEmail, otp: '' },
    validators: { onSubmit: verifyOtpFormSchema },
    onSubmitInvalid: ({ formApi }) => {
      if ((formApi.getFieldMeta('email')?.errors ?? []).length > 0) {
        setEditingEmail(true)
        emailInputRef.current?.focus()
        return
      }
      otpInputRef.current?.focus()
    },
    onSubmit: async ({ value }) => {
      if (verifyMutation.isPending) return
      setNotice(null)
      setClipboardError(undefined)
      await runVerifySubmit({
        email: (value.email || activeEmail).trim().toLowerCase(),
        otp: value.otp,
        verify: (input) => verifyMutation.mutateAsync(input),
        router,
        setNotice
      })
    }
  })

  useEffect(() => {
    if (activeEmail && form.getFieldValue('email') !== activeEmail) {
      form.setFieldValue('email', activeEmail)
    }
  }, [activeEmail, form])

  async function sendOtpTo(targetEmail: string) {
    setNotice(null)
    setClipboardError(undefined)
    try {
      await resendMutation.mutateAsync({ email: targetEmail, type: 'email-verification' })
      startCooldown(targetEmail)
      setNotice({
        variant: 'info',
        title: 'Kode verifikasi dikirim',
        message: `Jika ${targetEmail} menunggu aktivasi, kode 6 angka baru telah dikirim.`
      })
    } catch (error) {
      setNotice(extractServerErrorNotice(error, { title: 'Gagal mengirim kode' }).notice)
    }
  }

  function handleOtpChange(next: string) {
    setClipboardError(undefined)
    form.setFieldValue('otp', next)
    if (next.length < 6) {
      lastAutoSubmittedRef.current = null
      return
    }
    if (lastAutoSubmittedRef.current !== next) {
      lastAutoSubmittedRef.current = next
      void form.handleSubmit()
    }
  }

  async function handleSaveEmail(nextEmail: string): Promise<boolean> {
    setCustomEmail(nextEmail)
    safeStorage.set(PENDING_VERIFY_EMAIL_KEY, nextEmail, 'session')
    form.setFieldValue('email', nextEmail)
    form.setFieldValue('otp', '')
    setEditingEmail(false)
    lastAutoSubmittedRef.current = null
    await sendOtpTo(nextEmail)
    editButtonRef.current?.focus({ preventScroll: true })
    return true
  }

  return {
    form,
    activeEmail,
    showEmailDrawer: editingEmail || !activeEmail,
    clipboardError,
    setClipboardError,
    notice,
    setNotice,
    setEditingEmail,
    cooldown,
    verifying: verifyMutation.isPending,
    resending: resendMutation.isPending,
    editButtonRef,
    emailInputRef,
    otpInputRef,
    handleOtpChange,
    handleSaveEmail,
    sendOtpTo
  }
}

export function VerifyEmailForm({
  initialEmail,
  otpSent
}: {
  initialEmail?: string
  otpSent?: boolean
}) {
  const flow = useVerifyEmailController(initialEmail, otpSent)

  useEffect(() => {
    if (flow.showEmailDrawer) {
      flow.emailInputRef.current?.focus({ preventScroll: true })
    }
  }, [flow.emailInputRef, flow.showEmailDrawer])

  return (
    <div className="flex flex-col gap-6">
      <div>
        <VerifyHeader
          email={flow.activeEmail}
          editButtonRef={flow.editButtonRef}
          onEditEmail={() => {
            flow.setNotice(null)
            flow.setEditingEmail(true)
          }}
        />
        <AuthNoticeAlert notice={flow.notice} onDismiss={() => flow.setNotice(null)} />
        <EmailChangeDrawer
          open={flow.showEmailDrawer}
          value={flow.activeEmail}
          saving={flow.resending}
          inputRef={flow.emailInputRef}
          onApply={flow.handleSaveEmail}
          onCancel={() => {
            flow.setEditingEmail(false)
            flow.editButtonRef.current?.focus({ preventScroll: true })
          }}
        />
      </div>
      <form
        method="POST"
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          event.stopPropagation()
          void flow.form.handleSubmit()
        }}
        className="flex flex-col gap-5"
      >
        <flow.form.Field name="otp">
          {(field) => (
            <OtpCodeField
              code={field.state.value}
              error={
                flow.clipboardError ??
                getFirstFieldError(field.state.meta.errors, flow.form.state.submissionAttempts > 0)
              }
              inputRef={flow.otpInputRef}
              onChange={flow.handleOtpChange}
              onPasteClick={() =>
                void readClipboardOtp().then((pasted) => {
                  if (!pasted.digits) {
                    flow.setClipboardError(pasted.error)
                    flow.otpInputRef.current?.focus()
                    return
                  }
                  flow.handleOtpChange(pasted.digits)
                })
              }
            />
          )}
        </flow.form.Field>
        <Button type="submit" size="lg" className="w-full" disabled={flow.verifying}>
          {flow.verifying ? 'Memverifikasi kode…' : 'Verifikasi & lanjut'}
        </Button>
      </form>
      <VerifyFooter
        cooldown={flow.cooldown}
        resending={flow.resending}
        onResend={() =>
          flow.activeEmail ? void flow.sendOtpTo(flow.activeEmail) : flow.setEditingEmail(true)
        }
      />
    </div>
  )
}
