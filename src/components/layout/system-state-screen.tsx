'use client'

import Link from 'next/link'
import { useState, type ReactNode } from 'react'
import {
  CheckIcon,
  ClockCountdownIcon,
  CopyIcon,
  EnvelopeSimpleIcon,
  LockSimpleIcon,
  MagnifyingGlassIcon,
  ShieldWarningIcon,
  WarningCircleIcon,
  WhatsappLogoIcon,
  WrenchIcon
} from '@phosphor-icons/react'
import { NadiLogo } from '@/components/layout/nadi-logo'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { normalizeWhatsappHref } from '@/shared/platform-schemas'
import { ROUTES } from '@/shared/routes'
import { cn } from 'cn'

export type SystemStateTone = 'neutral' | 'info' | 'warning' | 'destructive'

export type SystemStateIconKind =
  | 'error'
  | 'not_found'
  | 'maintenance'
  | 'access_denied'
  | 'blocked'
  | 'update'

export type SystemStateSupportContact = {
  whatsapp?: string | null
  email?: string | null
}

const TONE_BOX_CLASSES: Record<SystemStateTone, string> = {
  neutral: 'bg-secondary text-foreground',
  info: 'bg-primary/10 text-primary',
  warning: 'bg-amber-500/12 text-amber-700 dark:text-amber-400',
  destructive: 'bg-destructive/10 text-destructive'
}

function StateIcon({ kind }: { kind: SystemStateIconKind }) {
  if (kind === 'not_found') return <MagnifyingGlassIcon className="size-6" aria-hidden="true" />
  if (kind === 'maintenance') return <WrenchIcon className="size-6" aria-hidden="true" />
  if (kind === 'access_denied') return <LockSimpleIcon className="size-6" aria-hidden="true" />
  if (kind === 'blocked') return <ShieldWarningIcon className="size-6" aria-hidden="true" />
  if (kind === 'update') return <ClockCountdownIcon className="size-6" aria-hidden="true" />
  return <WarningCircleIcon className="size-6" aria-hidden="true" />
}

function ReferenceCodeRow({ code }: { code: string }) {
  const [copied, setCopied] = useState(false)

  function handleCopy() {
    if (typeof navigator === 'undefined' || !navigator.clipboard) return
    void navigator.clipboard.writeText(code).then(() => {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    })
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-secondary/70 px-3.5 py-2.5 text-xs">
      <div className="flex min-w-0 items-center gap-2">
        <span className="text-muted-foreground">Kode referensi:</span>
        <span className="type-mono truncate font-medium text-foreground">{code}</span>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Salin kode referensi"
        onClick={handleCopy}
      >
        {copied ? <CheckIcon aria-hidden="true" /> : <CopyIcon aria-hidden="true" />}
      </Button>
    </div>
  )
}

function SupportContactBlock({ contact }: { contact: SystemStateSupportContact }) {
  const waHref = normalizeWhatsappHref(contact.whatsapp)
  const email = contact.email?.trim() || null
  if (!waHref && !email) return null

  return (
    <div className="flex flex-col gap-2 border-t border-border pt-4">
      <p className="text-xs font-medium text-muted-foreground">Butuh bantuan?</p>
      <div className="flex flex-wrap gap-2">
        {waHref && (
          <Button
            variant="outline"
            nativeButton={false}
            render={<a href={waHref} target="_blank" rel="noopener noreferrer" />}
          >
            <WhatsappLogoIcon data-icon="inline-start" aria-hidden="true" />
            <span>WhatsApp ({contact.whatsapp})</span>
          </Button>
        )}
        {email && (
          <Button variant="outline" nativeButton={false} render={<a href={`mailto:${email}`} />}>
            <EnvelopeSimpleIcon data-icon="inline-start" aria-hidden="true" />
            <span>{email}</span>
          </Button>
        )}
      </div>
    </div>
  )
}

export function SystemStateScreen({
  layout = 'page',
  tone = 'neutral',
  icon = 'error',
  title,
  description,
  dataSafeNote,
  metaLine,
  primaryAction,
  secondaryAction,
  referenceCode,
  supportContact,
  showBrand = layout === 'page',
  usePlainBrandLink = false,
  className
}: {
  layout?: 'page' | 'embedded'
  tone?: SystemStateTone
  icon?: SystemStateIconKind
  title: string
  description: string
  dataSafeNote?: string | null
  metaLine?: string | null
  primaryAction?: ReactNode
  secondaryAction?: ReactNode
  referenceCode?: string | null
  supportContact?: SystemStateSupportContact | null
  showBrand?: boolean
  usePlainBrandLink?: boolean
  className?: string
}) {
  const containerClass =
    layout === 'page'
      ? 'mx-auto flex min-h-dvh w-full max-w-lg flex-col justify-center px-5 py-12'
      : 'mx-auto flex min-h-[55vh] w-full max-w-lg flex-col justify-center py-8'

  const hasSupport = Boolean(
    supportContact &&
    (normalizeWhatsappHref(supportContact.whatsapp) || supportContact.email?.trim())
  )

  return (
    <div className={cn(containerClass, className)}>
      {showBrand &&
        (usePlainBrandLink ? (
          <a href={ROUTES.HOME} className="mb-5 inline-flex min-h-9 w-fit items-center rounded-lg">
            <NadiLogo />
          </a>
        ) : (
          <Link
            href={ROUTES.HOME}
            className="mb-5 inline-flex min-h-9 w-fit items-center rounded-lg"
          >
            <NadiLogo />
          </Link>
        ))}

      <Card className="flex flex-col gap-5 p-6 sm:p-7">
        <div className="flex flex-col gap-3">
          <div
            className={cn(
              'flex size-12 items-center justify-center rounded-2xl',
              TONE_BOX_CLASSES[tone]
            )}
          >
            <StateIcon kind={icon} />
          </div>
          <div className="flex flex-col gap-1.5">
            <h1 className="type-heading text-foreground">{title}</h1>
            <p className="type-body-sm text-muted-foreground">{description}</p>
          </div>
          {dataSafeNote && <p className="text-sm font-medium text-foreground">{dataSafeNote}</p>}
          {metaLine && <p className="text-xs text-muted-foreground">{metaLine}</p>}
        </div>

        {(primaryAction || secondaryAction) && (
          <div className="flex flex-wrap items-center gap-2.5">
            {primaryAction}
            {secondaryAction}
          </div>
        )}

        {referenceCode && <ReferenceCodeRow code={referenceCode} />}
        {hasSupport && supportContact && <SupportContactBlock contact={supportContact} />}
      </Card>
    </div>
  )
}
