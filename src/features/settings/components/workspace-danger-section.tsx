'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { DataErrorState, DataLoadingState } from '@/components/layout/state-views'
import { Button } from '@/components/ui/button'
import { useAuthMeQuery } from '@/features/auth'
import { ROUTES } from '@/shared/routes'
import { useSettingsMutations, useWorkspaceProfileQuery } from '../hooks/use-settings'
import { DeleteWorkspaceDialog } from './delete-workspace-dialog'
import { SettingsRow } from './settings-row'

export function WorkspaceDangerSection() {
  const router = useRouter()
  const userId = useAuthMeQuery(true).data?.user.id
  const query = useWorkspaceProfileQuery()
  const { deleteWorkspace } = useSettingsMutations()
  const [confirmOpen, setConfirmOpen] = useState(false)

  if (query.isPending) return <DataLoadingState rows={2} />
  if (query.isError) return <DataErrorState onRetry={() => void query.refetch()} />

  return (
    <SettingsRow title="Hapus Toko" description="Hanya pemilik utama yang bisa menghapus toko.">
      <div className="flex flex-col items-start gap-4 rounded-xl border border-destructive/30 bg-card p-5">
        <div className="flex flex-col gap-1">
          <p className="text-sm font-medium text-foreground">Hapus {query.data.name}</p>
          <p className="text-sm text-muted-foreground">
            Semua karyawan langsung kehilangan akses, dan kasir toko ini berhenti menerima
            transaksi.
          </p>
        </div>
        {query.data.ownerId === userId ? (
          <Button
            type="button"
            variant="destructive"
            disabled={deleteWorkspace.isPending}
            onClick={() => setConfirmOpen(true)}
          >
            Hapus Toko
          </Button>
        ) : (
          <p className="text-sm font-medium text-foreground">
            Akunmu bukan pemilik utama toko ini, jadi tombol hapus tidak tersedia.
          </p>
        )}
      </div>
      <DeleteWorkspaceDialog
        open={confirmOpen}
        workspaceName={query.data.name}
        pending={deleteWorkspace.isPending}
        onOpenChange={setConfirmOpen}
        onConfirm={() =>
          deleteWorkspace.mutate(undefined, {
            onSuccess: () => {
              setConfirmOpen(false)
              router.replace(ROUTES.DASHBOARD)
              router.refresh()
            }
          })
        }
      />
    </SettingsRow>
  )
}
