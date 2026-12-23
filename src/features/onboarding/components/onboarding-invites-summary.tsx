'use client'

import { useState } from 'react'
import { TrashIcon } from '@phosphor-icons/react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import {
  BUSINESS_TYPE_LABELS,
  DATA_SETUP_LABELS,
  ROLE_LABELS
} from '@/features/onboarding/components/onboarding-preview'
import type { InvitableRole, OnboardingDraft } from '@/features/onboarding/types'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const INVITABLE_ROLES: InvitableRole[] = ['manager', 'cashier', 'staff']

export function InvitesStep({
  draft,
  onChange
}: {
  draft: OnboardingDraft
  onChange: (patch: Partial<OnboardingDraft>) => void
}) {
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<InvitableRole>('cashier')
  const [error, setError] = useState<string | undefined>()

  function addInvite() {
    const trimmed = email.trim().toLowerCase()
    if (!EMAIL_RE.test(trimmed)) {
      setError('Masukkan alamat email yang valid.')
      return
    }
    if (draft.invites.some((item) => item.email === trimmed)) {
      setError('Email tersebut sudah masuk daftar.')
      return
    }
    if (draft.invites.length >= 5) {
      setError('Maksimal 5 undangan pada tahap penyiapan awal.')
      return
    }
    onChange({ invites: [...draft.invites, { email: trimmed, role }] })
    setEmail('')
    setError(undefined)
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-3 sm:grid-cols-[1fr_10rem_auto] sm:items-end">
        <Field data-invalid={error ? 'true' : undefined}>
          <FieldLabel htmlFor="invite-email">Email anggota</FieldLabel>
          <Input
            id="invite-email"
            name="inviteEmail"
            type="email"
            size="lg"
            autoComplete="email"
            spellCheck={false}
            enterKeyHint="next"
            placeholder="rekan@usaha.com…"
            value={email}
            aria-invalid={error ? 'true' : undefined}
            aria-describedby={error ? 'invite-email-error' : undefined}
            onChange={(event) => {
              setEmail(event.target.value)
              if (error) {
                setError(undefined)
              }
            }}
          />
          {error && <FieldError id="invite-email-error">{error}</FieldError>}
        </Field>

        <Field>
          <FieldLabel htmlFor="invite-role">Peran</FieldLabel>
          <Select
            value={role}
            onValueChange={(value) => {
              if (value === 'manager' || value === 'cashier' || value === 'staff') {
                setRole(value)
              }
            }}
          >
            <SelectTrigger id="invite-role" size="lg" className="w-full">
              <SelectValue placeholder="Pilih peran…" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {INVITABLE_ROLES.map((item) => (
                  <SelectItem key={item} value={item}>
                    {ROLE_LABELS[item]}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>

        <Button type="button" variant="outline" size="lg" onClick={addInvite}>
          Tambah
        </Button>
      </div>

      {draft.invites.length > 0 && (
        <ul className="flex flex-col gap-2" aria-label="Daftar undangan anggota">
          {draft.invites.map((invite) => (
            <li
              key={invite.email}
              className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-2.5 text-sm"
            >
              <div className="min-w-0">
                <p className="truncate font-medium text-foreground">{invite.email}</p>
                <p className="text-xs text-muted-foreground">{ROLE_LABELS[invite.role]}</p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Hapus ${invite.email}`}
                onClick={() =>
                  onChange({
                    invites: draft.invites.filter((item) => item.email !== invite.email)
                  })
                }
              >
                <TrashIcon aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function SummaryStep({ draft }: { draft: OnboardingDraft }) {
  return (
    <div className="flex flex-col gap-5">
      <Alert variant="info" role="status">
        <AlertTitle>Mode pratinjau antarmuka</AlertTitle>
        <AlertDescription>
          Ringkasan ini siap disambungkan ke endpoint pembuatan ruang kerja. Tidak ada data yang
          disimpan ke server pada contoh ini.
        </AlertDescription>
      </Alert>

      <dl className="grid gap-3 rounded-2xl border border-border bg-card p-5 text-sm">
        <div className="flex items-center justify-between gap-4 border-b border-border pb-3">
          <dt className="text-muted-foreground">Nama usaha</dt>
          <dd className="font-medium text-foreground">{draft.workspaceName.trim()}</dd>
        </div>
        <div className="flex items-center justify-between gap-4 border-b border-border pb-3">
          <dt className="text-muted-foreground">Jenis usaha</dt>
          <dd className="font-medium text-foreground">
            {BUSINESS_TYPE_LABELS[draft.businessType]}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-4 border-b border-border pb-3">
          <dt className="text-muted-foreground">Zona waktu</dt>
          <dd className="type-mono font-medium text-foreground">{draft.timezone}</dd>
        </div>
        <div className="flex items-center justify-between gap-4 border-b border-border pb-3">
          <dt className="text-muted-foreground">Sumber data awal</dt>
          <dd className="font-medium text-foreground">{DATA_SETUP_LABELS[draft.dataSetup]}</dd>
        </div>
        <div className="flex items-center justify-between gap-4">
          <dt className="text-muted-foreground">Undangan tim</dt>
          <dd className="type-numeric font-medium text-foreground">{draft.invites.length} orang</dd>
        </div>
      </dl>
    </div>
  )
}
