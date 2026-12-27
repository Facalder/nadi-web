'use client'

import { ArrowCounterClockwiseIcon } from '@phosphor-icons/react'
import { DataErrorState } from '@/components/layout/state-views'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { formatBusinessType, formatDateId } from '@/shared/format'
import { useDeletedWorkspacesQuery, useRestoreWorkspace } from '../hooks/use-workspace-deletion'

export function DeletedWorkspacesCard({ onRestored }: { onRestored?: () => void }) {
  const query = useDeletedWorkspacesQuery()
  const restore = useRestoreWorkspace()

  if (query.isError) return <DataErrorState onRetry={() => void query.refetch()} />
  if (!query.data || query.data.length === 0) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle>Toko yang dihapus</CardTitle>
        <CardDescription>
          Pulihkan untuk mendapatkan kembali menu, stok, transaksi, dan karyawannya.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="flex flex-col divide-y divide-border">
          {query.data.map((workspace) => {
            const restoring = restore.isPending && restore.variables === workspace.id
            return (
              <li
                key={workspace.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0"
              >
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-sm font-medium break-words text-foreground">
                    {workspace.name}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {formatBusinessType(workspace.businessType, workspace.businessTypeLabel)} · bisa
                    dipulihkan sampai {formatDateId(workspace.restoreUntil)}
                  </span>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  disabled={restore.isPending}
                  aria-label={`Pulihkan ${workspace.name}`}
                  onClick={() => {
                    void restore.mutateAsync(workspace.id).then(onRestored, () => undefined)
                  }}
                >
                  <ArrowCounterClockwiseIcon
                    weight="duotone"
                    data-icon="inline-start"
                    aria-hidden="true"
                  />
                  <span>{restoring ? 'Memulihkan…' : 'Pulihkan'}</span>
                </Button>
              </li>
            )
          })}
        </ul>
      </CardContent>
    </Card>
  )
}
