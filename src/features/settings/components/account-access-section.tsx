'use client'

import { Card } from '@/components/ui/card'
import { DataEmptyState } from '@/components/layout/state-views'
import { Badge } from '@/components/ui/badge'
import { useAuthMeQuery } from '@/features/auth'
import { formatIdr, PERMISSION_LABELS } from '@/shared/format'
import { PERMISSION_GROUPS } from '@/shared/rbac-labels'
import { SettingsRow } from './settings-row'

export function AccountAccessSection() {
  const workspace = useAuthMeQuery(true).data?.activeWorkspace
  if (!workspace) {
    return (
      <DataEmptyState
        title="Belum ada toko aktif"
        description="Buka salah satu toko untuk melihat jabatan dan izinmu di sana."
      />
    )
  }
  const activePerms = new Set(workspace.effectivePermissions)
  const isOwner = workspace.systemKey === 'owner'
  return (
    <SettingsRow
      title="Hak Akses"
      description={`Jabatan, batas nominal, dan ${workspace.effectivePermissions.length} izin aktifmu di ${workspace.workspaceName}.`}
      actions={<Badge variant={isOwner ? 'default' : 'secondary'}>{workspace.roleName}</Badge>}
    >
      <div className="flex flex-col gap-3">
        <Card className="grid grid-cols-1 gap-3 p-4 @lg/settings:grid-cols-2">
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-muted-foreground">Batas belanja stok</span>
            <span className="type-numeric text-sm font-semibold text-foreground">
              {isOwner
                ? 'Plafon pemilik toko'
                : workspace.maxPoAmountIdr !== null
                  ? formatIdr(workspace.maxPoAmountIdr)
                  : 'Ikuti aturan toko'}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-muted-foreground">Batas diskon promo</span>
            <span className="type-numeric text-sm font-semibold text-foreground">
              {isOwner
                ? 'Plafon pemilik toko'
                : workspace.maxDiscountPercent !== null
                  ? `${workspace.maxDiscountPercent}%`
                  : 'Ikuti aturan toko'}
            </span>
          </div>
        </Card>
        <div className="grid grid-cols-1 gap-3 @lg/settings:grid-cols-2">
          {PERMISSION_GROUPS.map((group) => {
            const granted = group.permissions.filter((p) => activePerms.has(p))
            if (granted.length === 0) return null
            return (
              <Card key={group.id} className="p-3 block gap-0">
                <p className="text-xs font-semibold text-muted-foreground">{group.label}</p>
                <ul className="mt-2 flex flex-col gap-1 text-sm text-foreground">
                  {granted.map((perm) => (
                    <li key={perm}>{PERMISSION_LABELS[perm]}</li>
                  ))}
                </ul>
              </Card>
            )
          })}
        </div>
      </div>
    </SettingsRow>
  )
}
