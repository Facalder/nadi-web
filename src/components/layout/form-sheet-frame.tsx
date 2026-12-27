'use client'

import { usePathname } from 'next/navigation'
import { useStore, type AnyFormApi } from '@tanstack/react-form'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ConfirmActionDialog } from '@/components/layout/state-views'
import { Alert, AlertAction, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from '@/components/ui/sheet'
import { useAuthMeQuery } from '@/features/auth'
import { useUnloadWarning } from '@/hooks/use-unload-warning'
import { readDraftJson, removeDraft, writeDraftJson } from '@/lib/draft-storage'

type StoredFormDraft = { savedAt: number; values: Record<string, unknown> }

function applySavedFormDraft(form: AnyFormApi, draft: Record<string, unknown>): boolean {
  const current = form.state.values as Record<string, unknown> | undefined
  if (!current || typeof current !== 'object') return false
  let applied = false
  for (const [key, value] of Object.entries(draft)) {
    if (key in current && value !== undefined && current[key] !== value) {
      form.setFieldValue(key as never, value as never)
      applied = true
    }
  }
  return applied
}

function readScopedDraft(
  key: string,
  serverUpdatedAt?: string | null
): Record<string, unknown> | null {
  const raw = readDraftJson<StoredFormDraft | Record<string, unknown> | null>(key, null)
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  if ('savedAt' in raw && 'values' in raw && typeof raw.savedAt === 'number') {
    if (serverUpdatedAt) {
      const serverMs = Date.parse(serverUpdatedAt)
      if (!Number.isNaN(serverMs) && serverMs > raw.savedAt) {
        removeDraft(key)
        return null
      }
    }
    return raw.values && typeof raw.values === 'object'
      ? (raw.values as Record<string, unknown>)
      : null
  }
  return raw as Record<string, unknown>
}

function focusFirstInvalidControl(formEl: HTMLFormElement | null): void {
  if (!formEl) return
  const target = formEl.querySelector<HTMLElement>(
    '[aria-invalid="true"], [data-invalid="true"] input, [data-invalid="true"] textarea, [data-invalid="true"] button'
  )
  if (!target) return
  target.focus()
  target.scrollIntoView({ behavior: 'smooth', block: 'center' })
}

function useScopedFormDraft(
  open: boolean,
  form: AnyFormApi,
  draftKey: string,
  serverUpdatedAt: string | null | undefined,
  formElRef: React.RefObject<HTMLFormElement | null>
) {
  const { dirty, values, isSubmitSuccessful, submissionAttempts } = useStore(form.store, (s) => ({
    dirty: s.isDirty,
    values: s.values,
    isSubmitSuccessful: s.isSubmitSuccessful,
    submissionAttempts: s.submissionAttempts
  }))
  const [restoredForKey, setRestoredForKey] = useState<string | null>(null)
  const restoredForKeyRef = useRef<string | null>(null)
  useUnloadWarning(open && dirty)

  useEffect(() => {
    if (!open) {
      restoredForKeyRef.current = null
      return
    }
    if (restoredForKeyRef.current === draftKey) return
    restoredForKeyRef.current = draftKey
    const timer = window.setTimeout(() => {
      const saved = readScopedDraft(draftKey, serverUpdatedAt)
      if (saved && applySavedFormDraft(form, saved)) setRestoredForKey(draftKey)
    }, 0)
    return () => window.clearTimeout(timer)
  }, [open, draftKey, serverUpdatedAt, form])

  useEffect(() => {
    if (open && dirty && !isSubmitSuccessful)
      writeDraftJson(draftKey, { savedAt: Date.now(), values })
  }, [open, dirty, isSubmitSuccessful, draftKey, values])

  useEffect(() => {
    if (isSubmitSuccessful) removeDraft(draftKey)
  }, [isSubmitSuccessful, draftKey])

  useEffect(() => {
    if (submissionAttempts > 0 && !isSubmitSuccessful) {
      window.requestAnimationFrame(() => focusFirstInvalidControl(formElRef.current))
    }
  }, [submissionAttempts, isSubmitSuccessful, formElRef])

  return {
    dirty,
    restoredDraft: open && !isSubmitSuccessful && restoredForKey === draftKey,
    clearRestored: () => setRestoredForKey(null)
  }
}

export function FormSheetFrame({
  open,
  onOpenChange,
  form,
  title,
  description,
  submitLabel,
  draftId,
  serverUpdatedAt,
  pending = false,
  pendingLabel = 'Menyimpan…',
  size = 'md',
  children
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  form: AnyFormApi
  title: string
  description: string
  submitLabel: string
  draftId?: string
  serverUpdatedAt?: string | null
  pending?: boolean
  pendingLabel?: string
  size?: 'md' | 'lg'
  children: ReactNode
}) {
  const pathname = usePathname()
  const workspaceId = useAuthMeQuery(false).data?.activeWorkspace?.workspaceId ?? 'global'
  const draftKey = `form-draft:${workspaceId}:${pathname}:${draftId ?? title}`
  const [confirmingDiscard, setConfirmingDiscard] = useState(false)
  const formElRef = useRef<HTMLFormElement | null>(null)
  const { dirty, restoredDraft, clearRestored } = useScopedFormDraft(
    open,
    form,
    draftKey,
    serverUpdatedAt,
    formElRef
  )

  const requestOpenChange = (next: boolean) => {
    if (!next && dirty) return setConfirmingDiscard(true)
    onOpenChange(next)
  }

  return (
    <Sheet open={open} onOpenChange={requestOpenChange}>
      <SheetContent side="right" size={size}>
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription>{description}</SheetDescription>
        </SheetHeader>
        <form
          ref={formElRef}
          method="POST"
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            event.stopPropagation()
            void form.handleSubmit()
          }}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-5">
            {restoredDraft && (
              <Alert variant="info" role="status">
                <AlertDescription>Draf terakhir dipulihkan.</AlertDescription>
                <AlertAction>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      removeDraft(draftKey)
                      form.reset()
                      clearRestored()
                    }}
                  >
                    Mulai dari awal
                  </Button>
                </AlertAction>
              </Alert>
            )}
            {children}
          </div>
          <SheetFooter className="flex-row justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => requestOpenChange(false)}>
              Batal
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? pendingLabel : submitLabel}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
      <ConfirmActionDialog
        open={confirmingDiscard}
        onOpenChange={setConfirmingDiscard}
        title="Buang perubahan yang belum disimpan?"
        description="Isian yang baru kamu ubah di form ini akan hilang."
        confirmLabel="Buang Perubahan"
        cancelLabel="Tetap di Sini"
        destructive
        onConfirm={() => {
          setConfirmingDiscard(false)
          removeDraft(draftKey)
          clearRestored()
          form.reset()
          onOpenChange(false)
        }}
      />
    </Sheet>
  )
}
