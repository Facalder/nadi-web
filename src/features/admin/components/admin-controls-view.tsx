'use client'

import Link from 'next/link'
import { type ReactNode, useEffect, useId, useState } from 'react'
import { useForm, useStore } from '@tanstack/react-form'
import { EnvelopeSimpleIcon, FloppyDiskIcon } from '@phosphor-icons/react'
import { MaintenanceOverlay } from '@/components/layout/maintenance-overlay'
import { PageHeader } from '@/components/layout/page-header'
import {
  AccessDeniedState,
  DataErrorState,
  DataLoadingState
} from '@/components/layout/state-views'
import { Button } from '@/components/ui/button'
import { Panel, PanelFooter } from '@/components/ui/panel'
import { useAuthMeQuery } from '@/features/auth'
import {
  requiresControlReauth,
  type AdminPlatformControlsDto,
  type UpdatePlatformControlsInput
} from '@/shared/platform-schemas'
import { ROUTES } from '@/shared/routes'
import { useAdminControlsQuery, useUpdateAdminControlsMutation } from '../hooks/use-admin'
import {
  AccessAndAiCard,
  AnnouncementControlCard,
  SupportContactCard
} from './admin-controls-cards'
import { AdminControlsConfirmDialog } from './admin-controls-confirm-dialog'
import {
  buildControlsPayload,
  buildEndMaintenancePayload,
  toFormValues,
  toIsoOrNull,
  validateControls
} from './admin-controls-form'
import { MaintenanceActiveAlert } from './admin-maintenance-active-alert'
import { MaintenanceControlCard, type ControlsFormValues } from './admin-maintenance-card'

function ControlsSaveBar({
  dirty,
  pending,
  onReset
}: {
  dirty: boolean
  pending: boolean
  onReset: () => void
}) {
  return (
    <Panel variant="muted">
      <PanelFooter className="justify-between gap-3 border-t-0 py-3">
        <span className="text-sm text-muted-foreground">
          {dirty ? 'Ada perubahan yang belum disimpan.' : 'Semua pengaturan sudah tersimpan.'}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {dirty && (
            <Button type="button" variant="outline" disabled={pending} onClick={onReset}>
              Batal
            </Button>
          )}
          <Button type="submit" disabled={pending || !dirty}>
            <FloppyDiskIcon data-icon="inline-start" aria-hidden="true" />
            <span>{pending ? 'Menyimpan…' : 'Simpan Pengaturan'}</span>
          </Button>
        </div>
      </PanelFooter>
    </Panel>
  )
}

function ControlSectionRow({
  title,
  description,
  children
}: {
  title: string
  description: string
  children: ReactNode
}) {
  const headingId = useId()
  return (
    <section
      aria-labelledby={headingId}
      className="grid min-w-0 grid-cols-1 gap-4 border-t border-border pt-8 first:border-t-0 first:pt-0 @3xl/controls:grid-cols-[minmax(0,17rem)_minmax(0,1fr)] @3xl/controls:gap-10"
    >
      <div className="flex min-w-0 flex-col gap-1">
        <h2 id={headingId} className="type-title text-foreground">
          {title}
        </h2>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="flex min-w-0 flex-col gap-4">{children}</div>
    </section>
  )
}

function ControlSections({
  values,
  errors,
  dirty,
  pending,
  onChange,
  onPreview,
  onReset
}: {
  values: ControlsFormValues
  errors: Partial<Record<keyof ControlsFormValues, string>>
  dirty: boolean
  pending: boolean
  onChange: <K extends keyof ControlsFormValues>(key: K, next: ControlsFormValues[K]) => void
  onPreview: () => void
  onReset: () => void
}) {
  return (
    <>
      <ControlSectionRow
        title="Mode Pemeliharaan"
        description="Kasir tidak bisa berjualan saat pemeliharaan aktif. Gunakan jam sepi atau jadwalkan lebih dulu."
      >
        <MaintenanceControlCard
          values={values}
          errors={errors}
          onChange={onChange}
          onPreview={onPreview}
        />
      </ControlSectionRow>
      <ControlSectionRow
        title="Pengumuman Global"
        description="Spanduk ringkas di bagian atas dasbor toko untuk informasi singkat ke semua pengguna."
      >
        <AnnouncementControlCard values={values} errors={errors} onChange={onChange} />
      </ControlSectionRow>
      <ControlSectionRow
        title="Akses & Asisten AI"
        description="Kendalikan pendaftaran akun baru dan operasional asisten AI untuk seluruh toko."
      >
        <AccessAndAiCard values={values} onChange={onChange} />
      </ControlSectionRow>
      <ControlSectionRow
        title="Kontak Bantuan"
        description="Tampil di dialog Hubungi Bantuan, halaman error, dan halaman pemeliharaan. Kosongkan jika tidak ditampilkan."
      >
        <SupportContactCard values={values} errors={errors} onChange={onChange} />
      </ControlSectionRow>
      <ControlsSaveBar dirty={dirty} pending={pending} onReset={onReset} />
    </>
  )
}

function AdminControlsFormInner({ initial }: { initial: AdminPlatformControlsDto }) {
  const updateMutation = useUpdateAdminControlsMutation()
  const [previewOpen, setPreviewOpen] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof ControlsFormValues, string>>>(
    {}
  )
  const [pendingSensitive, setPendingSensitive] = useState<UpdatePlatformControlsInput | null>(null)

  const form = useForm({
    defaultValues: toFormValues(initial),
    onSubmit: async ({ value }) => {
      const { data, errors } = validateControls(buildControlsPayload(value))
      setFieldErrors(errors)
      if (!data) return
      if (requiresControlReauth(initial, data)) {
        setPendingSensitive(data)
        return
      }
      await updateMutation.mutateAsync(data)
    }
  })
  const dirty = useStore(form.store, (state) => !state.isDefaultValue)

  useEffect(() => {
    form.reset(toFormValues(initial))
  }, [form, initial])

  function setControlField<K extends keyof ControlsFormValues>(
    key: K,
    next: ControlsFormValues[K]
  ) {
    form.setFieldValue(key, next as never)
  }

  return (
    <>
      <MaintenanceActiveAlert
        initial={initial}
        pending={updateMutation.isPending}
        onEnd={(onDone) =>
          updateMutation.mutate(buildEndMaintenancePayload(initial), { onSuccess: onDone })
        }
      />
      <form
        method="POST"
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          event.stopPropagation()
          void form.handleSubmit()
        }}
        className="@container/controls flex min-w-0 flex-col gap-8"
      >
        <form.Subscribe selector={(state) => state.values}>
          {(values) => (
            <>
              <ControlSections
                values={values}
                errors={fieldErrors}
                dirty={dirty}
                pending={updateMutation.isPending}
                onChange={setControlField}
                onPreview={() => setPreviewOpen(true)}
                onReset={() => {
                  form.reset(toFormValues(initial))
                  setFieldErrors({})
                }}
              />
              {previewOpen && (
                <MaintenanceOverlay
                  previewMode
                  onClosePreview={() => setPreviewOpen(false)}
                  message={values.maintenanceMessage}
                  estimatedEndAt={toIsoOrNull(values.maintenanceEstimatedEndAt)}
                  supportContact={{
                    whatsapp: values.supportWhatsapp.trim() || null,
                    email: values.supportEmail.trim() || null
                  }}
                />
              )}
            </>
          )}
        </form.Subscribe>
      </form>
      <AdminControlsConfirmDialog
        open={Boolean(pendingSensitive)}
        pending={updateMutation.isPending}
        summary="Perubahan ini memengaruhi akses seluruh pengguna Nadi Web. Tulis alasan singkat dan masukkan kata sandi akunmu."
        onOpenChange={(next) => {
          if (!next) setPendingSensitive(null)
        }}
        onConfirm={async ({ reason, currentPassword }) => {
          if (!pendingSensitive) return
          await updateMutation.mutateAsync({ ...pendingSensitive, reason, currentPassword })
          setPendingSensitive(null)
        }}
      />
    </>
  )
}

export function AdminControlsView() {
  const meQuery = useAuthMeQuery(true)
  const isSuperAdmin = meQuery.data?.user.role === 'super_admin'
  const controlsQuery = useAdminControlsQuery(isSuperAdmin)

  if (meQuery.isPending) return <DataLoadingState rows={4} />
  if (!isSuperAdmin) {
    return (
      <AccessDeniedState description="Halaman Kontrol Platform hanya tersedia untuk akun pengelola super admin." />
    )
  }

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Kontrol Platform"
        description="Atur mode pemeliharaan, pengumuman, pendaftaran, asisten AI, dan kontak bantuan."
        actions={
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href={ROUTES.ADMIN_BROADCASTS} />}
          >
            <EnvelopeSimpleIcon data-icon="inline-start" aria-hidden="true" />
            <span>Kabari Pemilik Toko</span>
          </Button>
        }
      />
      {controlsQuery.isPending ? (
        <DataLoadingState rows={5} />
      ) : controlsQuery.isError ? (
        <DataErrorState onRetry={() => void controlsQuery.refetch()} />
      ) : (
        <AdminControlsFormInner initial={controlsQuery.data} />
      )}
    </div>
  )
}
