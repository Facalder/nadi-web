'use client'

import {
  type OwnerTableColumnDef,
  type OwnerTableFilterDef,
  type OwnerTableSortDef
} from '@/components/layout/owner-data-table'
import { TableCodeChip, TableStatusBadge } from '@/components/layout/owner-table-cells'
import { Badge } from '@/components/ui/badge'
import { TableCell, TableHead, TableRow } from '@/components/ui/table'
import { TableRowActions } from '@/components/ui/table-row-actions'
import { isSubsetPermissions, type Permission } from '@/shared/permissions'
import type { MemberItem } from '../types'

export const MEMBER_SORTS: readonly OwnerTableSortDef<MemberItem>[] = [
  { value: 'name', label: 'Nama', compare: (a, b) => a.name.localeCompare(b.name) },
  { value: 'roleName', label: 'Jabatan', compare: (a, b) => a.roleName.localeCompare(b.roleName) },
  {
    value: 'status',
    label: 'Status',
    compare: (a, b) => Number(a.isActive) - Number(b.isActive)
  }
]

export const MEMBER_COLUMNS: readonly OwnerTableColumnDef[] = [
  { id: 'role', label: 'Jabatan' },
  { id: 'status', label: 'Status' }
]

export const matchesMemberSearch = (row: MemberItem, q: string) =>
  row.name.toLowerCase().includes(q) ||
  row.email.toLowerCase().includes(q) ||
  row.roleName.toLowerCase().includes(q) ||
  (row.employeeCode ?? '').toLowerCase().includes(q) ||
  (row.jobTitle ?? '').toLowerCase().includes(q)

export function canManageTargetMember(params: {
  member: MemberItem
  actorUserId: string
  actorIsOwner: boolean
  actorPermissions: readonly Permission[]
}): boolean {
  if (params.member.systemKey === 'owner') return false
  if (params.member.userId === params.actorUserId) return false
  if (params.actorIsOwner) return true
  return isSubsetPermissions(params.member.effectivePermissions, params.actorPermissions)
}

export function renderMemberHeader(visibleCols: Record<string, boolean>, canManage: boolean) {
  return (
    <TableRow>
      <TableHead>Karyawan</TableHead>
      {visibleCols.role && <TableHead>Jabatan</TableHead>}
      {visibleCols.status && <TableHead>Status</TableHead>}
      {canManage && (
        <TableHead className="w-28 text-right">
          <span className="sr-only">Aksi</span>
        </TableHead>
      )}
    </TableRow>
  )
}

export function buildMemberFilters(
  roleNamesFromApi: readonly string[],
  items: readonly MemberItem[] | undefined
): OwnerTableFilterDef<MemberItem>[] {
  const roleNames = Array.from(
    new Set([...roleNamesFromApi, ...(items ?? []).map((m) => m.roleName)])
  )
  return [
    ...(roleNames.length > 0
      ? [
          {
            key: 'roleName',
            label: 'Filter Jabatan',
            options: roleNames.map((name) => ({ value: name, label: name })),
            matches: (row: MemberItem, selected: readonly string[]) =>
              selected.includes(row.roleName)
          }
        ]
      : []),
    {
      key: 'status',
      label: 'Filter Status Akun',
      options: [
        { value: 'active', label: 'Aktif' },
        { value: 'inactive', label: 'Nonaktif' }
      ],
      matches: (row, selected) => selected.includes(row.isActive ? 'active' : 'inactive')
    }
  ]
}

export function MemberTableRow(props: {
  member: MemberItem
  visibleCols: Record<string, boolean>
  canManage: boolean
  canManageTarget: boolean
  onEdit: () => void
  onToggleActive: () => void
  onResetPass: () => void
  onDelete: () => void
}) {
  const { member, visibleCols, canManage, canManageTarget } = props
  const grantCount = member.extraPermissions?.grant.length ?? 0
  const revokeCount = member.extraPermissions?.revoke.length ?? 0
  return (
    <TableRow onRowClick={canManage && canManageTarget ? props.onEdit : undefined}>
      <TableCell>
        <div className="flex flex-col gap-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-medium text-foreground">{member.name}</span>
            {member.employeeCode && <TableCodeChip>{member.employeeCode}</TableCodeChip>}
            {member.mustChangePassword && <Badge variant="outline">Belum ganti sandi</Badge>}
          </div>
          <span className="text-xs text-muted-foreground">
            {member.email}
            {member.jobTitle ? ` · ${member.jobTitle}` : ''}
          </span>
        </div>
      </TableCell>
      {visibleCols.role && (
        <TableCell>
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant={member.systemKey === 'owner' ? 'default' : 'secondary'}>
              {member.roleName}
            </Badge>
            {(grantCount > 0 || revokeCount > 0) && (
              <span className="text-xs text-muted-foreground">
                {grantCount > 0 ? `+${grantCount}` : ''}
                {grantCount > 0 && revokeCount > 0 ? '/' : ''}
                {revokeCount > 0 ? `-${revokeCount}` : ''} izin
              </span>
            )}
          </div>
        </TableCell>
      )}
      {visibleCols.status && (
        <TableCell>
          <TableStatusBadge
            tone={member.isActive ? 'active' : 'muted'}
            label={member.isActive ? 'Aktif' : 'Nonaktif'}
          />
        </TableCell>
      )}
      {canManage && (
        <TableCell className="text-right">
          {canManageTarget && (
            <TableRowActions
              rowLabel={member.name}
              onEdit={props.onEdit}
              onDelete={props.onDelete}
              moreActions={[
                {
                  label: member.isActive ? 'Nonaktifkan' : 'Aktifkan kembali',
                  onSelect: props.onToggleActive
                },
                ...(member.provisionedBy
                  ? [{ label: 'Ganti kata sandi sementara', onSelect: props.onResetPass }]
                  : [])
              ]}
            />
          )}
        </TableCell>
      )}
    </TableRow>
  )
}
