'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { TrashIcon } from '@phosphor-icons/react'
import { DataErrorState, DataLoadingState } from '@/components/layout/state-views'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { useAuthMeQuery } from '@/features/auth'
import { getPublicEnv } from '@/shared/env'
import { ROUTES } from '@/shared/routes'
import { useWorkspaceProfileQuery } from '../hooks/use-settings'
import { DeleteWorkspaceDialog } from './delete-workspace-dialog'
import { SettingsRow } from './settings-row'

export function WorkspaceDangerSection() {
  const router = useRouter()
  const userId = useAuthMeQuery(true).data?.user.id
  const query = useWorkspaceProfileQuery()
  const [confirmOpen, setConfirmOpen] = useState(false)

  if (query.isPending) return <DataLoadingState rows={2} />
  if (query.isError) return <DataErrorState onRetry={() => void query.refetch()} />

  return (
    <SettingsRow title="Hapus Toko" description="Hanya pemilik utama yang bisa menghapus toko.">
      <Card>
        <CardContent className="flex flex-col items-start gap-4">
          <div className="flex flex-col gap-1">
            <p className="text-sm font-medium text-foreground">Hapus {query.data.name}</p>
            <p className="text-sm text-muted-foreground">
              Karyawan langsung tidak bisa membuka toko ini dan kasir berhenti menerima transaksi.
              Butuh kode dari email, dan bisa dipulihkan dalam{' '}
              {getPublicEnv().NEXT_PUBLIC_TRASH_RETENTION_DAYS} hari.
            </p>
          </div>
          {query.data.ownerId === userId ? (
            <Button type="button" variant="destructive" onClick={() => setConfirmOpen(true)}>
              <TrashIcon weight="duotone" data-icon="inline-start" aria-hidden="true" />
              <span>Hapus Toko</span>
            </Button>
          ) : (
            <p className="text-sm font-medium text-foreground">
              Akunmu bukan pemilik utama toko ini, jadi tombol hapus tidak tersedia.
            </p>
          )}
        </CardContent>
      </Card>
      <DeleteWorkspaceDialog
        open={confirmOpen}
        workspaceName={query.data.name}
        onOpenChange={setConfirmOpen}
        onDeleted={() => {
          setConfirmOpen(false)
          router.replace(ROUTES.DASHBOARD)
          router.refresh()
        }}
      />
    </SettingsRow>
  )
}
