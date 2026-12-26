'use client'

import { ChatCircleTextIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { getTemplatesForPermissions } from '@/shared/chat-schemas'
import type { Permission } from '@/shared/permissions'

export function ChatTemplatePicker({
  userName,
  permissions,
  disabled,
  onPick
}: {
  userName: string
  permissions: readonly Permission[]
  disabled: boolean
  onPick: (prompt: string) => void
}) {
  const templates = getTemplatesForPermissions(permissions)
  const firstName = userName.trim().split(/\s+/)[0] || 'Pemilik'

  return (
    <div className="flex flex-col gap-4 py-2">
      <div className="flex flex-col gap-1">
        <p className="font-heading text-base font-semibold text-foreground">
          Halo, {firstName}. Ada yang bisa dibantu?
        </p>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Pilih salah satu tombol di bawah supaya tidak perlu mengetik dari awal, atau tulis
          pertanyaanmu sendiri.
        </p>
      </div>
      <div className="flex flex-col gap-2">
        {templates.map((template) => (
          <Button
            key={template.id}
            type="button"
            variant="outline"
            disabled={disabled}
            onClick={() => onPick(template.prompt)}
            className="h-auto w-full justify-start gap-3 px-3.5 py-3 text-left whitespace-normal"
          >
            <ChatCircleTextIcon
              weight="duotone"
              aria-hidden="true"
              className="mt-0.5 shrink-0 text-primary"
            />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-sm font-medium text-foreground">{template.label}</span>
              <span className="text-xs font-normal text-muted-foreground">{template.hint}</span>
            </span>
          </Button>
        ))}
      </div>
    </div>
  )
}
