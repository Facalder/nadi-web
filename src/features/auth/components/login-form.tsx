'use client'

import Link from 'next/link'
import { useRef, useState, type FormEvent } from 'react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldError, FieldLabel, FieldSeparator } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PasswordField } from '@/features/auth/components/password-field'
import { ROUTES } from '@/shared/routes'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type FormErrors = {
  email?: string
  password?: string
}

function validateLogin(email: string, password: string): FormErrors {
  const errors: FormErrors = {}
  if (!email.trim()) {
    errors.email = 'Masukkan alamat email.'
  } else if (!EMAIL_RE.test(email.trim())) {
    errors.email = 'Format email belum sesuai.'
  }
  if (!password) {
    errors.password = 'Masukkan kata sandi.'
  }
  return errors
}

function LoginHeader({ notice }: { notice: string | null }) {
  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 className="type-heading text-foreground">Masuk ke akun</h1>
        <p className="type-body-sm text-muted-foreground">
          Belum punya akun?{' '}
          <Link
            href={ROUTES.REGISTER}
            className="font-medium text-primary underline-offset-4 hover:underline dark:text-[#6699FF]"
          >
            Daftar sekarang
          </Link>
        </p>
      </div>
      {notice && (
        <Alert variant="info" role="status">
          <AlertTitle>Mode pratinjau antarmuka</AlertTitle>
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      )}
    </>
  )
}

function LoginEmailField({
  inputRef,
  value,
  error,
  onChange,
  onBlur
}: {
  inputRef: React.RefObject<HTMLInputElement | null>
  value: string
  error?: string
  onChange: (value: string) => void
  onBlur: () => void
}) {
  return (
    <Field data-invalid={error ? 'true' : undefined}>
      <FieldLabel htmlFor="login-email">Email</FieldLabel>
      <Input
        ref={inputRef}
        id="login-email"
        name="email"
        type="email"
        size="lg"
        autoComplete="username"
        spellCheck={false}
        enterKeyHint="next"
        placeholder="nama@usaha.com…"
        required
        value={value}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? 'login-email-error' : undefined}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
      />
      {error && <FieldError id="login-email-error">{error}</FieldError>}
    </Field>
  )
}

function LoginActions({
  remember,
  onRememberChange,
  onSsoClick
}: {
  remember: boolean
  onRememberChange: (checked: boolean) => void
  onSsoClick: () => void
}) {
  return (
    <>
      <div className="flex items-center gap-2.5">
        <Checkbox
          id="login-remember"
          name="remember"
          checked={remember}
          onCheckedChange={(checked) => onRememberChange(Boolean(checked))}
        />
        <Label htmlFor="login-remember" className="text-sm font-normal text-foreground">
          Ingat saya di perangkat ini
        </Label>
      </div>
      <Button type="submit" size="lg" className="w-full">
        Masuk
      </Button>
      <FieldSeparator>atau</FieldSeparator>
      <Button type="button" variant="outline" size="lg" className="w-full" onClick={onSsoClick}>
        Masuk dengan SSO
      </Button>
    </>
  )
}

export function LoginForm() {
  const emailRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(false)
  const [touched, setTouched] = useState({ email: false, password: false })
  const [errors, setErrors] = useState<FormErrors>({})
  const [notice, setNotice] = useState<string | null>(null)

  function handleBlur(field: 'email' | 'password') {
    setTouched((prev) => ({ ...prev, [field]: true }))
    const next = validateLogin(email, password)
    setErrors((prev) => ({ ...prev, [field]: next[field] }))
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setNotice(null)
    const next = validateLogin(email, password)
    setTouched({ email: true, password: true })
    setErrors(next)
    if (next.email) {
      emailRef.current?.focus()
      return
    }
    if (next.password) {
      passwordRef.current?.focus()
      return
    }
    setNotice(
      `Formulir valid untuk ${email.trim()}${remember ? ' (ingat sesi)' : ''}. Endpoint autentikasi belum dihubungkan pada pratinjau UI ini.`
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <LoginHeader notice={notice} />

      <form method="POST" noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
        <LoginEmailField
          inputRef={emailRef}
          value={email}
          error={errors.email}
          onChange={(next) => {
            setEmail(next)
            setNotice(null)
            if (errors.email) {
              setErrors((prev) => ({ ...prev, email: undefined }))
            }
          }}
          onBlur={() => {
            if (touched.email || email.length > 0) {
              handleBlur('email')
            }
          }}
        />

        <PasswordField
          id="login-password"
          name="password"
          label="Kata sandi"
          value={password}
          autoComplete="current-password"
          placeholder="Masukkan kata sandi…"
          enterKeyHint="done"
          error={errors.password}
          inputRef={passwordRef}
          onChange={(next) => {
            setPassword(next)
            setNotice(null)
            if (errors.password) {
              setErrors((prev) => ({ ...prev, password: undefined }))
            }
          }}
          onBlur={() => {
            if (touched.password || password.length > 0) {
              handleBlur('password')
            }
          }}
          labelTrailing={
            <Link
              href={ROUTES.FORGOT_PASSWORD}
              className="text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              Lupa kata sandi?
            </Link>
          }
        />

        <LoginActions
          remember={remember}
          onRememberChange={setRemember}
          onSsoClick={() => setNotice('Penyedia SSO belum terhubung pada pratinjau antarmuka ini.')}
        />
      </form>
    </div>
  )
}
