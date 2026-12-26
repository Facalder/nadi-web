'use client'

import { Item } from '@/components/ui/item'
import { CopyIcon } from '@phosphor-icons/react'
import { toast } from '@/lib/toast'
import { DataErrorState, DataLoadingState } from '@/components/layout/state-views'
import { Button } from '@/components/ui/button'
import { useAuthMeQuery } from '@/features/auth'
import { formatDateId } from '@/shared/format'
import { hasPermission } from '@/shared/permissions'
import { useWorkspaceProfileQuery } from '../hooks/use-settings'
import type { WorkspaceProfile } from '../types'
import { SettingsRow } from './settings-row'
import { WorkspaceLogoRow } from './workspace-logo-row'
import { WorkspaceProfileForm } from './workspace-profile-form'

function WorkspaceMetaRow({ profile }: { profile: WorkspaceProfile }) {
  async function handleCopySlug() {
    try {
      await navigator.clipboard.writeText(profile.slug)
      toast.success('Kode toko disalin.')
    } catch {
      toast.error('Kode toko belum bisa disalin. Salin manual dari layar.')
    }
  }
  return (
    <SettingsRow
      title="Data Tetap"
      description="Ditetapkan saat toko dibuat dan tidak bisa diubah."
    >
      <Item
        variant="outline"
        render={<dl />}
        className="grid grid-cols-1 gap-4 rounded-xl border border-border bg-card p-5 text-sm @lg/settings:grid-cols-3"
      >
        <div className="flex min-w-0 flex-col gap-0.5">
          <dt className="text-muted-foreground">Kode toko</dt>
          <dd className="flex min-w-0 items-center gap-1.5">
            <span className="type-mono truncate font-medium text-foreground" title={profile.slug}>
              {profile.slug}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Salin kode toko"
              onClick={() => void handleCopySlug()}
            >
              <CopyIcon aria-hidden="true" />
            </Button>
          </dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="text-muted-foreground">Mata uang</dt>
          <dd className="font-medium text-foreground">{profile.currency}</dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="text-muted-foreground">Terdaftar sejak</dt>
          <dd className="font-medium text-foreground">{formatDateId(profile.createdAt)}</dd>
        </div>
      </Item>
    </SettingsRow>
  )
}

export function WorkspaceProfileSection() {
  const permissions = useAuthMeQuery(true).data?.activeWorkspace?.effectivePermissions ?? []
  const canManage = hasPermission(permissions, 'workspace:manage')
  const query = useWorkspaceProfileQuery()

  if (query.isPending) return <DataLoadingState rows={4} />
  if (query.isError) return <DataErrorState onRetry={() => void query.refetch()} />

  return (
    <>
      <WorkspaceLogoRow
        profile={query.data}
        canEdit={canManage && hasPermission(permissions, 'media:manage')}
      />
      <WorkspaceProfileForm profile={query.data} canManage={canManage} />
      <WorkspaceMetaRow profile={query.data} />
    </>
  )
}
