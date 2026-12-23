'use client'

import Link from 'next/link'
import { useRef, useState, type FormEvent } from 'react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { ROUTES } from '@/shared/routes'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function ForgotPasswordForm() {
  const emailRef = useRef<HTMLInputElement>(null)
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | undefined>()
  const [notice, setNotice] = useState<string | null>(null)

  function validate(value: string): string | undefined {
    if (!value.trim()) {
      return 'Masukkan alamat email terdaftar.'
    }
    if (!EMAIL_RE.test(value.trim())) {
      return 'Format email belum sesuai.'
    }
    return undefined
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setNotice(null)
    const nextError = validate(email)
    setError(nextError)
    if (nextError) {
      emailRef.current?.focus()
      return
    }
    setNotice(
      `Permintaan atur ulang kata sandi untuk ${email.trim()} valid. Hubungkan ke endpoint auth untuk mengirim tautan email.`
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="type-heading text-foreground">Atur ulang kata sandi</h1>
        <p className="type-body-sm text-muted-foreground">
          Masukkan email akun Anda untuk menerima tautan pemulihan.
        </p>
      </div>

      {notice && (
        <Alert variant="info" role="status">
          <AlertTitle>Mode pratinjau antarmuka</AlertTitle>
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      )}

      <form method="POST" noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
        <Field data-invalid={error ? 'true' : undefined}>
          <FieldLabel htmlFor="forgot-email">Email</FieldLabel>
          <Input
            ref={emailRef}
            id="forgot-email"
            name="email"
            type="email"
            size="lg"
            autoComplete="username"
            spellCheck={false}
            enterKeyHint="done"
            placeholder="nama@usaha.com…"
            required
            value={email}
            aria-invalid={error ? 'true' : undefined}
            aria-describedby={error ? 'forgot-email-error' : undefined}
            onChange={(event) => {
              setEmail(event.target.value)
              setNotice(null)
              if (error) {
                setError(undefined)
              }
            }}
            onBlur={() => {
              if (email.length > 0) {
                setError(validate(email))
              }
            }}
          />
          {error && <FieldError id="forgot-email-error">{error}</FieldError>}
        </Field>

        <Button type="submit" size="lg" className="w-full">
          Kirim tautan pemulihan
        </Button>

        <p className="text-center text-sm text-muted-foreground">
          <Link
            href={ROUTES.LOGIN}
            className="font-medium text-foreground underline-offset-4 hover:underline"
          >
            Kembali ke halaman masuk
          </Link>
        </p>
      </form>
    </div>
  )
}
