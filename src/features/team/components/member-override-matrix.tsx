'use client'

import { Label } from '@/components/ui/label'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { FieldSet, FieldLegend } from '@/components/ui/field'
import { PERMISSION_LABELS } from '@/shared/format'
import {
  hasPermission,
  resolveEffectivePermissions,
  type MemberPermissionOverrides,
  type Permission
} from '@/shared/permissions'
import { PERMISSION_GROUPS } from '@/shared/rbac-labels'
import type { RoleItem } from '../types'

function toggleOverridePermission(
  perm: Permission,
  inBaseRole: boolean,
  current: MemberPermissionOverrides,
  nextChecked: boolean
): MemberPermissionOverrides {
  const grant = new Set(current.grant)
  const revoke = new Set(current.revoke)
  if (inBaseRole) {
    grant.delete(perm)
    if (nextChecked) revoke.delete(perm)
    else revoke.add(perm)
  } else {
    revoke.delete(perm)
    if (nextChecked) grant.add(perm)
    else grant.delete(perm)
  }
  return { grant: Array.from(grant), revoke: Array.from(revoke) }
}

export function MemberOverrideMatrix(props: {
  role: RoleItem | undefined
  overrides: MemberPermissionOverrides
  actorPermissions: readonly Permission[]
  actorIsOwner: boolean
  onChange: (next: MemberPermissionOverrides) => void
}) {
  const { role, overrides, actorPermissions, actorIsOwner, onChange } = props
  if (!role || role.systemKey === 'owner') {
    return (
      <Card className="p-3.5 text-sm text-muted-foreground block gap-0">
        Jabatan Pemilik selalu memiliki akses penuh dan tidak memerlukan penyesuaian izin khusus.
      </Card>
    )
  }
  const baseSet = new Set(role.permissions)
  const effective = new Set(
    resolveEffectivePermissions({
      systemKey: role.systemKey,
      rolePermissions: role.permissions,
      overrides
    })
  )
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="type-label">Izin khusus karyawan ({effective.size} izin aktif)</span>
        <span className="text-xs text-muted-foreground">
          +{overrides.grant.length} tambahan · -{overrides.revoke.length} dicabut
        </span>
      </div>
      {PERMISSION_GROUPS.map((group) => (
        <Card key={group.id} className="block gap-0 p-3">
          <FieldSet className="gap-0">
            <FieldLegend
              variant="label"
              className="mb-2 text-xs font-semibold text-muted-foreground"
            >
              {group.label}
            </FieldLegend>
            <div className="grid grid-cols-1 gap-1">
              {group.permissions.map((perm) => {
                const allowed = actorIsOwner || hasPermission(actorPermissions, perm)
                return (
                  <Label
                    key={perm}
                    className="flex min-h-9 cursor-pointer items-center justify-between gap-2 rounded-md px-1.5 text-sm leading-snug font-normal hover:bg-accent/50 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50"
                  >
                    <span className="flex items-center gap-2">
                      <Checkbox
                        disabled={!allowed}
                        checked={effective.has(perm)}
                        onCheckedChange={(next) =>
                          onChange(
                            toggleOverridePermission(
                              perm,
                              baseSet.has(perm),
                              overrides,
                              Boolean(next)
                            )
                          )
                        }
                      />
                      <span>{PERMISSION_LABELS[perm]}</span>
                    </span>
                    {overrides.grant.includes(perm) && (
                      <Badge variant="secondary">Izin tambahan</Badge>
                    )}
                    {overrides.revoke.includes(perm) && (
                      <Badge variant="destructive">Dicabut</Badge>
                    )}
                  </Label>
                )
              })}
            </div>
          </FieldSet>
        </Card>
      ))}
    </div>
  )
}
