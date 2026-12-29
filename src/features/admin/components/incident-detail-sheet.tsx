'use client'

import { useForm } from '@tanstack/react-form'
import { type ReactNode, useRef } from 'react'
import { StorefrontIcon } from '@phosphor-icons/react'
import { TableStatusBadge } from '@/components/layout/owner-table-cells'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from '@/components/ui/sheet'
import { Textarea } from '@/components/ui/textarea'
import { getFirstFieldError } from '@/lib/form-helpers'
import { formatDateTimeId, formatNumberId } from '@/shared/format'
import { describeEmailStatus } from '@/shared/monitoring-format'
import { INCIDENT_RULE_TEXT, INCIDENT_SEVERITY_LABELS } from '@/shared/monitoring-labels'
import { acknowledgeFormSchema } from '@/shared/monitoring-schemas'
import { useAcknowledgeIncidentMutation } from '../hooks/use-monitoring'
import type { IncidentDto } from '../types'
import { SEVERITY_TONES } from './incident-visuals'

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 px-4 py-2.5">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right text-foreground">{children}</dd>
    </div>
  )
}

function IncidentFacts({ incident }: { incident: IncidentDto }) {
  return (
    <Card className="block gap-0 p-0 text-sm">
      <dl className="divide-y divide-border">
        <DetailRow label="Tingkat">
          <TableStatusBadge
            tone={SEVERITY_TONES[incident.severity]}
            label={INCIDENT_SEVERITY_LABELS[incident.severity]}
          />
        </DetailRow>
        <DetailRow label="Muncul">{formatDateTimeId(incident.openedAt)}</DetailRow>
        <DetailRow label="Terakhir terdeteksi">
          {formatDateTimeId(incident.lastDetectedAt)} · {formatNumberId(incident.detectionCount)}{' '}
          kali
        </DetailRow>
        {incident.resolvedAt && (
          <DetailRow label="Pulih">{formatDateTimeId(incident.resolvedAt)}</DetailRow>
        )}
        {incident.acknowledgedAt && (
          <DetailRow label="Ditangani">
            {incident.acknowledgedByName ? `${incident.acknowledgedByName} · ` : ''}
            {formatDateTimeId(incident.acknowledgedAt)}
          </DetailRow>
        )}
        {incident.acknowledgedNote && (
          <DetailRow label="Catatan">{incident.acknowledgedNote}</DetailRow>
        )}
        <DetailRow label="Email">{describeEmailStatus(incident)}</DetailRow>
      </dl>
    </Card>
  )
}

function DetailSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1">
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      <p className="text-sm text-pretty text-muted-foreground">{children}</p>
    </section>
  )
}

function useAcknowledgeForm(incidentId: string, onDone: () => void) {
  const mutation = useAcknowledgeIncidentMutation()
  const form = useForm({
    defaultValues: { note: '' },
    validators: { onSubmit: acknowledgeFormSchema },
    onSubmit: async ({ value }) => {
      await mutation.mutateAsync({ incidentId, note: value.note.trim() })
      onDone()
    }
  })
  return { form, pending: mutation.isPending }
}

function IncidentDetail({
  incident,
  onClose,
  onOpenStore
}: {
  incident: IncidentDto
  onClose: () => void
  onOpenStore: (workspaceId: string) => void
}) {
  const { form, pending } = useAcknowledgeForm(incident.id, onClose)
  const canAcknowledge = incident.status === 'open'
  const storeId = incident.workspaceId

  return (
    <form
      method="POST"
      noValidate
      aria-label="Tindak lanjut masalah"
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(event) => {
        event.preventDefault()
        event.stopPropagation()
        form.handleSubmit().catch(() => undefined)
      }}
    >
      <SheetBody className="flex flex-col gap-5">
        <DetailSection title="Yang terjadi">{incident.summary}</DetailSection>
        <DetailSection title="Kemungkinan penyebab">{incident.cause}</DetailSection>
        <DetailSection title="Langkah berikutnya">{incident.action}</DetailSection>
        <p className="text-xs text-muted-foreground">
          {incident.analysisSource === 'ai'
            ? 'Penyebab dan langkah ditulis AI. Angkanya dihitung sistem.'
            : 'Penyebab dan langkah memakai teks bawaan sistem.'}
        </p>
        <IncidentFacts incident={incident} />
        <DetailSection title="Aturan yang dipakai">
          {INCIDENT_RULE_TEXT[incident.kind]}
        </DetailSection>
        {canAcknowledge && (
          <form.Field name="note">
            {(field) => {
              const error = getFirstFieldError(field.state.meta.errors, true)
              return (
                <Field data-invalid={Boolean(error)}>
                  <FieldLabel htmlFor="incident-note">Catatan (boleh kosong)</FieldLabel>
                  <Textarea
                    id="incident-note"
                    name="note"
                    rows={3}
                    autoComplete="off"
                    placeholder="Contoh: Pemilik sudah dihubungi lewat WhatsApp…"
                    aria-invalid={Boolean(error)}
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(event) => field.handleChange(event.target.value)}
                  />
                  <FieldDescription>
                    Masalah yang ditangani tidak dikirim lagi ke email dan selesai sendiri setelah
                    pulih.
                  </FieldDescription>
                  {error && <FieldError>{error}</FieldError>}
                </Field>
              )
            }}
          </form.Field>
        )}
      </SheetBody>
      <SheetFooter>
        {storeId && (
          <Button type="button" variant="outline" onClick={() => onOpenStore(storeId)}>
            <StorefrontIcon data-icon="inline-start" aria-hidden="true" />
            <span>Lihat Toko</span>
          </Button>
        )}
        {canAcknowledge ? (
          <Button type="submit" disabled={pending}>
            {pending ? 'Menyimpan…' : 'Tandai Ditangani'}
          </Button>
        ) : (
          <Button type="button" variant="outline" onClick={onClose}>
            Tutup
          </Button>
        )}
      </SheetFooter>
    </form>
  )
}

export function IncidentDetailSheet({
  incident,
  onClose,
  onOpenStore
}: {
  incident: IncidentDto | null
  onClose: () => void
  onOpenStore: (workspaceId: string) => void
}) {
  const titleRef = useRef<HTMLHeadingElement>(null)
  return (
    <Sheet open={Boolean(incident)} onOpenChange={(next) => !next && onClose()}>
      <SheetContent side="right" size="lg" initialFocus={titleRef}>
        <SheetHeader>
          <SheetTitle ref={titleRef} tabIndex={-1} className="outline-none">
            {incident?.title ?? 'Detail masalah'}
          </SheetTitle>
          <SheetDescription>
            {incident?.workspaceName ?? 'Layanan Nadi untuk seluruh toko'}
          </SheetDescription>
        </SheetHeader>
        {incident && (
          <IncidentDetail
            key={incident.id}
            incident={incident}
            onClose={onClose}
            onOpenStore={onOpenStore}
          />
        )}
      </SheetContent>
    </Sheet>
  )
}
