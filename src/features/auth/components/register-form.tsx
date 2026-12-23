'use client'

import Link from 'next/link'
import { useRef, useState, type FormEvent } from 'react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { PasswordField } from '@/features/auth/components/password-field'
import { ROUTES } from '@/shared/routes'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type FormErrors = {
  name?: string
  email?: string
  password?: string
}

function validateRegister(name: string, email: string, password: string): FormErrors {
  const errors: FormErrors = {}
  if (name.trim().length < 2) {
    errors.name = 'Nama lengkap minimal 2 karakter.'
  }
  if (!email.trim()) {
    errors.email = 'Masukkan alamat email.'
  } else if (!EMAIL_RE.test(email.trim())) {
    errors.email = 'Format email belum sesuai.'
  }
  if (password.length < 8) {
    errors.password = 'Kata sandi minimal 8 karakter.'
  }
  return errors
}

function RegisterIdentityFields({
  nameRef,
  emailRef,
  name,
  email,
  errors,
  onNameChange,
  onEmailChange,
  onNameBlur,
  onEmailBlur
}: {
  nameRef: React.RefObject<HTMLInputElement | null>
  emailRef: React.RefObject<HTMLInputElement | null>
  name: string
  email: string
  errors: FormErrors
  onNameChange: (value: string) => void
  onEmailChange: (value: string) => void
  onNameBlur: () => void
  onEmailBlur: () => void
}) {
  return (
    <>
      <Field data-invalid={errors.name ? 'true' : undefined}>
        <FieldLabel htmlFor="register-name">Nama lengkap</FieldLabel>
        <Input
          ref={nameRef}
          id="register-name"
          name="name"
          type="text"
          size="lg"
          autoComplete="name"
          enterKeyHint="next"
          placeholder="Nama lengkap Anda…"
          required
          value={name}
          aria-invalid={errors.name ? 'true' : undefined}
          aria-describedby={errors.name ? 'register-name-error' : undefined}
          onChange={(event) => onNameChange(event.target.value)}
          onBlur={onNameBlur}
        />
        {errors.name && <FieldError id="register-name-error">{errors.name}</FieldError>}
      </Field>

      <Field data-invalid={errors.email ? 'true' : undefined}>
        <FieldLabel htmlFor="register-email">Email</FieldLabel>
        <Input
          ref={emailRef}
          id="register-email"
          name="email"
          type="email"
          size="lg"
          autoComplete="username"
          spellCheck={false}
          enterKeyHint="next"
          placeholder="nama@usaha.com…"
          required
          value={email}
          aria-invalid={errors.email ? 'true' : undefined}
          aria-describedby={errors.email ? 'register-email-error' : undefined}
          onChange={(event) => onEmailChange(event.target.value)}
          onBlur={onEmailBlur}
        />
        {errors.email && <FieldError id="register-email-error">{errors.email}</FieldError>}
      </Field>
    </>
  )
}

function RegisterHeader({ notice }: { notice: string | null }) {
  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 className="type-heading text-foreground">Buat akun baru</h1>
        <p className="type-body-sm text-muted-foreground">
          Sudah punya akun?{' '}
          <Link
            href={ROUTES.LOGIN}
            className="font-medium text-primary underline-offset-4 hover:underline dark:text-[#6699FF]"
          >
            Masuk di sini
          </Link>
        </p>
      </div>
      {notice && (
        <Alert variant="info" role="status">
          <AlertTitle>Mode pratinjau antarmuka</AlertTitle>
          <AlertDescription>
            {notice}{' '}
            <Link href={ROUTES.ONBOARDING} className="font-medium underline underline-offset-4">
              Lanjut lihat alur penyiapan
            </Link>
          </AlertDescription>
        </Alert>
      )}
    </>
  )
}

export function RegisterForm() {
  const nameRef = useRef<HTMLInputElement>(null)
  const emailRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [touched, setTouched] = useState({ name: false, email: false, password: false })
  const [errors, setErrors] = useState<FormErrors>({})
  const [notice, setNotice] = useState<string | null>(null)

  function handleBlur(field: keyof FormErrors) {
    setTouched((prev) => ({ ...prev, [field]: true }))
    const next = validateRegister(name, email, password)
    setErrors((prev) => ({ ...prev, [field]: next[field] }))
  }

  function clearField(field: keyof FormErrors) {
    setNotice(null)
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }))
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setNotice(null)
    const next = validateRegister(name, email, password)
    setTouched({ name: true, email: true, password: true })
    setErrors(next)
    if (next.name) {
      nameRef.current?.focus()
      return
    }
    if (next.email) {
      emailRef.current?.focus()
      return
    }
    if (next.password) {
      passwordRef.current?.focus()
      return
    }
    setNotice(
      `Data pendaftaran untuk ${name.trim()} (${email.trim()}) valid. Hubungkan ke endpoint registrasi untuk melanjutkan ke verifikasi email.`
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <RegisterHeader notice={notice} />
      <form method="POST" noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
        <RegisterIdentityFields
          nameRef={nameRef}
          emailRef={emailRef}
          name={name}
          email={email}
          errors={errors}
          onNameChange={(next) => {
            setName(next)
            clearField('name')
          }}
          onEmailChange={(next) => {
            setEmail(next)
            clearField('email')
          }}
          onNameBlur={() => (touched.name || name.length > 0) && handleBlur('name')}
          onEmailBlur={() => (touched.email || email.length > 0) && handleBlur('email')}
        />
        <PasswordField
          id="register-password"
          name="password"
          label="Kata sandi"
          value={password}
          autoComplete="new-password"
          placeholder="Minimal 8 karakter…"
          enterKeyHint="done"
          minLength={8}
          description="Minimal 8 karakter. Gunakan pengelola kata sandi perangkat bila tersedia."
          error={errors.password}
          inputRef={passwordRef}
          onChange={(next) => {
            setPassword(next)
            clearField('password')
          }}
          onBlur={() => (touched.password || password.length > 0) && handleBlur('password')}
        />
        <Button type="submit" size="lg" className="w-full">
          Buat akun
        </Button>
      </form>
    </div>
  )
}
