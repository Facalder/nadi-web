'use client'

import Link from 'next/link'
import { InfoIcon, WarningCircleIcon } from '@phosphor-icons/react'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  BUSINESS_TYPE_LABELS,
  formatFileSize,
  formatTimezoneLabel,
  STARTER_PRODUCT_TEMPLATES
} from '@/features/onboarding/components/onboarding-preview'
import type { OnboardingSubmitIssue } from '@/features/onboarding/hooks/use-onboarding-submit'
import type { OnboardingDraft } from '@/features/onboarding/types'
import { ROUTES } from '@/shared/routes'
import { formatIdr } from '@/shared/format'
import { cn } from 'cn'

function describeDataSetup(
  draft: OnboardingDraft,
  uploadedImportId?: string | null,
  importFileName?: string | null
): string {
  if (draft.dataSetup === 'starter_pack') {
    const samples = STARTER_PRODUCT_TEMPLATES[draft.businessType]
    const excluded = new Set(draft.excludedStarterSkus)
    const count = samples.filter((item) => !excluded.has(item.sku)).length
    return `${count} dari ${samples.length} contoh menu ${BUSINESS_TYPE_LABELS[draft.businessType]}`
  }
  if (draft.dataSetup === 'manual_quick') {
    return draft.quickProducts.length > 0
      ? `${draft.quickProducts.length} barang siap dimasukkan`
      : 'Belum ada barang (bisa ditambah di dashboard)'
  }
  if (draft.dataSetup === 'import_csv') {
    if (uploadedImportId) {
      return importFileName
        ? `${importFileName} (sudah diunggah)`
        : 'Berkas sudah diunggah, siap dimasukkan'
    }
    if (!draft.importPreview) {
      return 'Perlu pilih ulang berkas (atau ubah pilihan)'
    }
    const detail =
      draft.importPreview.rowCount !== null
        ? `${draft.importPreview.rowCount} baris`
        : formatFileSize(draft.importPreview.sizeBytes)
    return `${draft.importPreview.fileName} (${detail})`
  }
  return 'Kosong dulu, isi nanti di dashboard'
}

function SummaryRow({
  label,
  value,
  editLabel,
  bold,
  alignRight,
  withBorder,
  onEdit
}: {
  label: string
  value: string
  editLabel: string
  bold?: boolean
  alignRight?: boolean
  withBorder?: boolean
  onEdit?: () => void
}) {
  return (
    <div
      className={cn(
        'flex items-center justify-between gap-4',
        withBorder && 'border-b border-border pb-3'
      )}
    >
      <dt className="text-muted-foreground">{label}</dt>
      <dd
        className={cn(
          'flex items-center gap-2 text-foreground',
          bold ? 'font-semibold' : 'font-medium',
          alignRight && 'text-right'
        )}
      >
        <span>{value}</span>
        {onEdit && (
          <Button type="button" variant="ghost" size="xs" aria-label={editLabel} onClick={onEdit}>
            Ubah
          </Button>
        )}
      </dd>
    </div>
  )
}

function SummaryIssueAlert({ issue }: { issue: OnboardingSubmitIssue }) {
  return (
    <Alert variant="destructive" role="alert">
      <WarningCircleIcon aria-hidden="true" />
      <AlertTitle>{issue.title}</AlertTitle>
      <AlertDescription>
        <p>{issue.message}</p>
        {issue.rowErrors && issue.rowErrors.length > 0 && (
          <ul className="mt-2 list-disc space-y-1 pl-4 text-[13px]">
            {issue.rowErrors.slice(0, 5).map((entry) => (
              <li key={`${entry.row}-${entry.message}`}>
                Baris {entry.row}: {entry.message}
              </li>
            ))}
          </ul>
        )}
      </AlertDescription>
      {issue.workspaceCreated && (
        <AlertAction>
          <Link
            href={ROUTES.DASHBOARD}
            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
          >
            Lanjut ke dashboard
          </Link>
        </AlertAction>
      )}
    </Alert>
  )
}

export function SummaryStep({
  draft,
  statusText,
  issue,
  isSubmitting,
  workspaceCreated = false,
  uploadedImportId = null,
  importFileName = null,
  onEditStep,
  onTryPos
}: {
  draft: OnboardingDraft
  statusText: string | null
  issue: OnboardingSubmitIssue | null
  isSubmitting: boolean
  workspaceCreated?: boolean
  uploadedImportId?: string | null
  importFileName?: string | null
  onEditStep: (stepIndex: number) => void
  onTryPos: () => void
}) {
  const editIdentity = !isSubmitting && !workspaceCreated ? () => onEditStep(0) : undefined
  const editData = !isSubmitting ? () => onEditStep(1) : undefined

  return (
    <div className="flex flex-col gap-5">
      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <dl className="grid gap-3 p-5 text-sm">
          <SummaryRow
            label="Nama toko"
            value={draft.workspaceName.trim()}
            editLabel="Ubah nama toko"
            bold
            withBorder
            onEdit={editIdentity}
          />
          <SummaryRow
            label="Jenis usaha"
            value={BUSINESS_TYPE_LABELS[draft.businessType]}
            editLabel="Ubah jenis usaha"
            withBorder
            onEdit={editIdentity}
          />
          <SummaryRow
            label="Zona waktu"
            value={formatTimezoneLabel(draft.timezone)}
            editLabel="Ubah zona waktu"
            withBorder
            onEdit={editIdentity}
          />
          <SummaryRow
            label="Isi barang awal"
            value={describeDataSetup(draft, uploadedImportId, importFileName)}
            editLabel="Ubah isi barang awal"
            alignRight
            onEdit={editData}
          />
        </dl>

        {draft.dataSetup === 'manual_quick' && draft.quickProducts.length > 0 && (
          <ul className="divide-y divide-border border-t border-border bg-[var(--surface-footer)] px-5 text-sm">
            {draft.quickProducts.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 py-2.5">
                <span className="truncate text-foreground">{item.name}</span>
                <span className="type-numeric shrink-0 text-[13px] text-muted-foreground">
                  {formatIdr(item.price)} · Stok {item.stock} {item.unit}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {statusText && !issue && (
        <Alert variant="info" role="status">
          <InfoIcon aria-hidden="true" />
          <AlertTitle>Sedang menyiapkan toko</AlertTitle>
          <AlertDescription>{statusText}</AlertDescription>
        </Alert>
      )}
      {issue && <SummaryIssueAlert issue={issue} />}
      <p className="text-center text-[13px] text-muted-foreground">
        Karyawan kasir atau manajer bisa ditambahkan langsung dari menu Tim di dashboard tanpa
        undangan email.
      </p>
      <div className="flex justify-center">
        <Button
          type="button"
          variant="outline"
          size="default"
          disabled={isSubmitting}
          onClick={onTryPos}
        >
          Buat toko & coba tampilan kasir
        </Button>
      </div>
    </div>
  )
}
