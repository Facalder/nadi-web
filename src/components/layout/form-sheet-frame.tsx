'use client'

import { usePathname } from 'next/navigation'
import { useStore, type AnyFormApi } from '@tanstack/react-form'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ConfirmActionDialog } from '@/components/layout/state-views'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from '@/components/ui/sheet'
import { useUnloadWarning } from '@/hooks/use-unload-warning'
import { readDraftJson, removeDraft, writeDraftJson } from '@/lib/draft-storage'

function applySavedFormDraft(form: AnyFormApi, draft: Record<string, unknown>): void {
  const current = form.state.values as Record<string, unknown> | undefined
  if (!current || typeof current !== 'object') return
  for (const [key, value] of Object.entries(draft)) {
    if (key in current && value !== undefined) {
      form.setFieldValue(key as never, value as never)
    }
  }
}

export function FormSheetFrame({
  open,
  onOpenChange,
  form,
  title,
  description,
  submitLabel,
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
  pending?: boolean
  pendingLabel?: string
  size?: 'md' | 'lg'
  children: ReactNode
}) {
  const pathname = usePathname()
  const draftKey = `form-draft:${pathname}:${title}`
  const { dirty, values, isSubmitSuccessful } = useStore(form.store, (state) => ({
    dirty: state.isDirty,
    values: state.values,
    isSubmitSuccessful: state.isSubmitSuccessful
  }))
  const [confirmingDiscard, setConfirmingDiscard] = useState(false)
  const restoredForOpenRef = useRef(false)
  useUnloadWarning(open && dirty)

  useEffect(() => {
    if (!open) {
      restoredForOpenRef.current = false
      return
    }
    if (restoredForOpenRef.current) return
    restoredForOpenRef.current = true
    const saved = readDraftJson<Record<string, unknown> | null>(draftKey, null)
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
      applySavedFormDraft(form, saved)
    }
  }, [open, draftKey, form])

  useEffect(() => {
    if (!open || !dirty || isSubmitSuccessful) return
    writeDraftJson(draftKey, values)
  }, [open, dirty, isSubmitSuccessful, draftKey, values])

  useEffect(() => {
    if (isSubmitSuccessful) {
      removeDraft(draftKey)
    }
  }, [isSubmitSuccessful, draftKey])

  const requestOpenChange = (next: boolean) => {
    if (!next && dirty) return setConfirmingDiscard(true)
    onOpenChange(next)
  }

  return (
    <Sheet open={open} onOpenChange={requestOpenChange}>
      <SheetContent side="right" className={size === 'lg' ? 'sm:max-w-lg' : 'sm:max-w-md'}>
        <SheetHeader className="border-b border-border">
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription>{description}</SheetDescription>
        </SheetHeader>
        <form
          method="POST"
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            event.stopPropagation()
            void form.handleSubmit()
          }}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-5">{children}</div>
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
          form.reset()
          onOpenChange(false)
        }}
      />
    </Sheet>
  )
}
