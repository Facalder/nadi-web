'use client'

import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { useRef } from 'react'
import { UploadSimpleIcon } from '@phosphor-icons/react'
import { ProductImage } from '@/components/layout/product-image'
import { Button } from '@/components/ui/button'
import { useMediaUploadMutation } from '@/features/media'
import { getPublicEnv } from '@/shared/env'
import { useSettingsMutations } from '../hooks/use-settings'
import type { WorkspaceProfile } from '../types'
import { SettingsRow } from './settings-row'

export function WorkspaceLogoRow({
  profile,
  canEdit
}: {
  profile: WorkspaceProfile
  canEdit: boolean
}) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const upload = useMediaUploadMutation({ successToast: false })
  const { saveWorkspace } = useSettingsMutations()
  const pending = upload.isPending || saveWorkspace.isPending

  function handleFile(file: File | undefined) {
    if (!file) return
    upload.mutate(
      { file, category: 'workspace_logo' },
      { onSuccess: (asset) => saveWorkspace.mutate({ logoAssetId: asset.id }) }
    )
  }

  return (
    <SettingsRow
      title="Logo"
      description={`Tampil di struk kasir. JPG, PNG, atau WebP, maks ${getPublicEnv().NEXT_PUBLIC_MAX_IMAGE_UPLOAD_MB} MB.`}
    >
      <Card className="flex flex-wrap items-center gap-4 p-5 flex-row">
        <ProductImage
          src={profile.logoUrl}
          alt={`Logo ${profile.name}`}
          sizes="80px"
          className="size-20 shrink-0 rounded-xl border border-border bg-background"
          imageClassName="object-contain p-1.5"
        />
        {canEdit ? (
          <div className="flex flex-wrap items-center gap-2">
            <Input
              ref={inputRef}
              type="file"
              name="workspace-logo"
              autoComplete="off"
              placeholder="Pilih logo…"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              tabIndex={-1}
              aria-hidden="true"
              onChange={(event) => {
                handleFile(event.target.files?.[0])
                event.target.value = ''
              }}
            />
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => inputRef.current?.click()}
            >
              <UploadSimpleIcon aria-hidden="true" />
              <span>{pending ? 'Menyimpan…' : profile.logoUrl ? 'Ganti Logo' : 'Unggah Logo'}</span>
            </Button>
            {profile.logoUrl && (
              <Button
                type="button"
                variant="ghost"
                disabled={pending}
                onClick={() => saveWorkspace.mutate({ logoAssetId: null })}
              >
                Lepas Logo
              </Button>
            )}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            {profile.logoUrl ? 'Logo toko saat ini.' : 'Toko ini belum memakai logo.'}
          </p>
        )}
      </Card>
    </SettingsRow>
  )
}
