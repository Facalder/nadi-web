'use client'

import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { useForm } from '@tanstack/react-form'
import { WarningCircleIcon } from '@phosphor-icons/react'
import { toast } from '@/lib/toast'
import {
  BusinessTypeLabelField,
  WORKSPACE_BUSINESS_OPTIONS,
  WORKSPACE_TIMEZONES,
  WorkspaceNameField,
  WorkspaceSelectField,
  WorkspaceStarterOption
} from '@/components/layout/create-workspace-fields'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { triggerInitialScan } from '@/features/approvals'
import {
  detectBrowserTimezone,
  generateStarterMenuDraft,
  useCreateWorkspaceMutation,
  useSeedStarterMutation
} from '@/features/onboarding'
import { getFirstFieldError } from '@/lib/form-helpers'
import { normalizeOperationalError } from '@/shared/api-error'
import { createWorkspaceFormSchema } from '@/shared/auth-schemas'
import type { BusinessType } from '@/shared/enums'
import { createRandomUuid } from '@/shared/random-id'
import { ROUTES } from '@/shared/routes'

type FormValues = {
  name: string
  businessType: BusinessType
  businessTypeLabel: string
  timezone: string
}

const defaultValues = (): FormValues => ({
  name: '',
  businessType: 'coffee_shop',
  businessTypeLabel: '',
  timezone: detectBrowserTimezone()
})

function useCreateWorkspaceDialogState(onOpenChange: (open: boolean) => void) {
  const queryClient = useQueryClient()
  const router = useRouter()
  const nameInputRef = useRef<HTMLInputElement>(null)
  const idempotencyKeyRef = useRef<string>(createRandomUuid())
  const [seedStarter, setSeedStarter] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const createWorkspace = useCreateWorkspaceMutation()
  const seedStarterCatalog = useSeedStarterMutation()
  const isSubmitting = busy || createWorkspace.isPending || seedStarterCatalog.isPending

  function resetDialogState(resetForm: () => void) {
    setSubmitError(null)
    setSeedStarter(false)
    idempotencyKeyRef.current = createRandomUuid()
    resetForm()
  }

  function syncWorkspaceAiQueries() {
    return Promise.all(
      ['chat', 'approvals', 'overview', 'governance', 'notifications'].map((key) =>
        queryClient.invalidateQueries({ queryKey: [key] })
      )
    )
  }

  async function runStarterSeed(value: FormValues): Promise<boolean> {
    if (!seedStarter) return false
    const customItems =
      value.businessType === 'other_fnb'
        ? await generateStarterMenuDraft({
            businessTypeLabel: value.businessTypeLabel.trim(),
            workspaceName: value.name.trim()
          }).then(
            (res) => res.items,
            () => undefined
          )
        : undefined
    return seedStarterCatalog.mutateAsync({ excludeSkus: [], customItems }).then(
      () => false,
      () => true
    )
  }

  const form = useForm({
    defaultValues: defaultValues(),
    validators: { onChange: createWorkspaceFormSchema, onSubmit: createWorkspaceFormSchema },
    onSubmitInvalid: ({ formApi }) => {
      const nameInvalid = (formApi.getFieldMeta('name')?.errors.length ?? 0) > 0
      if (nameInvalid) nameInputRef.current?.focus()
      else document.getElementById('create-ws-business-label')?.focus()
    },
    onSubmit: async ({ value, formApi }) => {
      setSubmitError(null)
      setBusy(true)
      try {
        const created = await createWorkspace.mutateAsync({
          payload: {
            ...value,
            name: value.name.trim(),
            businessTypeLabel:
              value.businessType === 'other_fnb' ? value.businessTypeLabel.trim() : undefined
          },
          idempotencyKey: idempotencyKeyRef.current
        })
        const starterFailed = await runStarterSeed(value)
        setBusy(false)
        resetDialogState(() => formApi.reset(defaultValues()))
        onOpenChange(false)
        const msg = starterFailed
          ? `Toko ${created.workspace.name} dibuat, namun contoh menu gagal ditambahkan.`
          : `Toko ${created.workspace.name} berhasil dibuat. Asisten sedang menyinkronkan data…`
        toast[starterFailed ? 'info' : 'success'](msg)
        void syncWorkspaceAiQueries()
        void triggerInitialScan()
          .catch(() => undefined)
          .finally(() => {
            void syncWorkspaceAiQueries()
          })
        router.push(ROUTES.OWNER)
        router.refresh()
      } catch (error) {
        setBusy(false)
        setSubmitError(normalizeOperationalError(error).message)
      }
    }
  })

  function handleOpenChange(nextOpen: boolean) {
    if (isSubmitting) return
    if (!nextOpen) resetDialogState(() => form.reset(defaultValues()))
    onOpenChange(nextOpen)
  }

  return {
    form,
    nameInputRef,
    seedStarter,
    setSeedStarter,
    submitError,
    setSubmitError,
    isSubmitting,
    handleOpenChange
  }
}

function DialogBusinessLabel({
  form,
  disabled
}: {
  form: ReturnType<typeof useCreateWorkspaceDialogState>['form']
  disabled: boolean
}) {
  return (
    <form.Subscribe selector={(state) => state.values.businessType === 'other_fnb'}>
      {(isOther) =>
        isOther && (
          <form.Field name="businessTypeLabel">
            {(field) => (
              <BusinessTypeLabelField
                id="create-ws-business-label"
                value={field.state.value}
                error={getFirstFieldError(
                  field.state.meta.errors,
                  field.state.meta.isBlurred || form.state.submissionAttempts > 0
                )}
                disabled={disabled}
                onBlur={field.handleBlur}
                onChange={field.handleChange}
              />
            )}
          </form.Field>
        )
      }
    </form.Subscribe>
  )
}

export function CreateWorkspaceDialog({
  open,
  onOpenChange
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const s = useCreateWorkspaceDialogState(onOpenChange)
  const { form, isSubmitting } = s

  return (
    <Dialog open={open} onOpenChange={s.handleOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Tambah toko baru</DialogTitle>
          <DialogDescription>
            Toko baru langsung aktif setelah dibuat. Pengaturan dan katalog bisa diubah kapan saja.
          </DialogDescription>
        </DialogHeader>
        <form
          method="POST"
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            e.stopPropagation()
            void form.handleSubmit()
          }}
          className="flex min-h-0 flex-1 flex-col"
        >
          <DialogBody>
            {s.submitError && (
              <Alert variant="destructive" role="alert">
                <WarningCircleIcon aria-hidden="true" />
                <AlertTitle>Gagal membuat toko</AlertTitle>
                <AlertDescription>{s.submitError}</AlertDescription>
              </Alert>
            )}
            <form.Field name="name">
              {(field) => (
                <WorkspaceNameField
                  inputRef={s.nameInputRef}
                  value={field.state.value}
                  error={getFirstFieldError(
                    field.state.meta.errors,
                    field.state.meta.isBlurred || form.state.submissionAttempts > 0
                  )}
                  disabled={isSubmitting}
                  onBlur={field.handleBlur}
                  onChange={(next) => {
                    s.setSubmitError(null)
                    field.handleChange(next)
                  }}
                />
              )}
            </form.Field>
            <div className="grid grid-cols-1 gap-4">
              <form.Field name="businessType">
                {(f) => (
                  <WorkspaceSelectField
                    label="Jenis usaha"
                    value={f.state.value}
                    disabled={isSubmitting}
                    options={WORKSPACE_BUSINESS_OPTIONS}
                    onChange={(v) => f.handleChange(v as BusinessType)}
                  />
                )}
              </form.Field>
              <form.Field name="timezone">
                {(f) => (
                  <WorkspaceSelectField
                    label="Zona waktu toko"
                    value={f.state.value}
                    disabled={isSubmitting}
                    options={WORKSPACE_TIMEZONES}
                    onChange={(v) => f.handleChange(v)}
                  />
                )}
              </form.Field>
            </div>
            <DialogBusinessLabel form={form} disabled={isSubmitting} />
            <WorkspaceStarterOption
              checked={s.seedStarter}
              disabled={isSubmitting}
              onChange={s.setSeedStarter}
            />
          </DialogBody>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => s.handleOpenChange(false)}
            >
              Batal
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Membuat toko…' : 'Buat toko'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
