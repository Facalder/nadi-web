'use client'

import { ChatCircleDotsIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'

export function ChatFab({ onClick }: { onClick: () => void }) {
  return (
    <Button
      type="button"
      onClick={onClick}
      aria-label="Buka asisten toko"
      className="fixed right-5 bottom-5 z-30 size-11 rounded-full px-0 shadow-[var(--shadow-float)] sm:w-auto sm:px-4"
    >
      <ChatCircleDotsIcon weight="duotone" aria-hidden="true" />
      <span className="hidden sm:inline">Tanya Asisten</span>
    </Button>
  )
}
