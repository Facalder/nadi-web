'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { ConfirmActionDialog } from '@/components/layout/state-views'

function resolveInternalHref(event: MouseEvent): string | null {
  if (event.defaultPrevented || event.button !== 0) return null
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null
  const anchor = event.target instanceof Element ? event.target.closest('a[href]') : null
  if (!(anchor instanceof HTMLAnchorElement)) return null
  if ((anchor.target && anchor.target !== '_self') || anchor.hasAttribute('download')) return null
  const url = new URL(anchor.href)
  if (url.origin !== window.location.origin || url.href === window.location.href) return null
  return `${url.pathname}${url.search}${url.hash}`
}

export function UnsavedChangesGuard({ dirty }: { dirty: boolean }) {
  const router = useRouter()
  const [pendingHref, setPendingHref] = useState<string | null>(null)

  useEffect(() => {
    if (!dirty) return
    function handleClick(event: MouseEvent) {
      const href = resolveInternalHref(event)
      if (!href) return
      event.preventDefault()
      event.stopPropagation()
      setPendingHref(href)
    }
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault()
    }
    document.addEventListener('click', handleClick, { capture: true })
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => {
      document.removeEventListener('click', handleClick, { capture: true })
      window.removeEventListener('beforeunload', handleBeforeUnload)
    }
  }, [dirty])

  return (
    <ConfirmActionDialog
      open={pendingHref !== null}
      onOpenChange={(next) => !next && setPendingHref(null)}
      title="Buang perubahan yang belum disimpan?"
      description="Isian yang baru kamu ubah di halaman ini akan hilang jika kamu pindah sekarang."
      confirmLabel="Buang Perubahan"
      cancelLabel="Tetap di Sini"
      destructive
      onConfirm={() => {
        const href = pendingHref
        setPendingHref(null)
        if (href) router.push(href)
      }}
    />
  )
}
