'use client'

import { useMemo, useState } from 'react'
import { OwnerDataTable } from '@/components/layout/owner-data-table'
import { PageHeaderButton } from '@/components/layout/page-header'
import { AccessDeniedState, DataLoadingState } from '@/components/layout/state-views'
import { useAuthMeQuery } from '@/features/auth'
import { useCursorStack, useDebouncedValue, useUrlSearchValue } from '@/hooks/use-table-state'
import { hasPermission } from '@/shared/permissions'
import { useMembersQuery, useRolesQuery, useTeamMutations } from '../hooks/use-team'
import type { MemberItem } from '../types'
import type { ProvisionedCredentials } from './member-credentials-dialogs'
import { MemberDialogs } from './member-dialogs'
import {
  buildMemberFilters,
  canManageTargetMember,
  matchesMemberSearch,
  MEMBER_COLUMNS,
  MEMBER_SORTS,
  MemberTableRow,
  renderMemberHeader
} from './member-table-helpers'

function useMembersModalState() {
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<MemberItem | null>(null)
  const [createdCreds, setCreatedCreds] = useState<ProvisionedCredentials | null>(null)
  const [resetTarget, setResetTarget] = useState<MemberItem | null>(null)
  const [deleting, setDeleting] = useState<MemberItem | null>(null)
  return {
    open,
    setOpen,
    editing,
    setEditing,
    createdCreds,
    setCreatedCreds,
    resetTarget,
    setResetTarget,
    deleting,
    setDeleting
  }
}

export function MembersView() {
  const meQuery = useAuthMeQuery(true)
  const me = meQuery.data
  const permissions = me?.activeWorkspace?.effectivePermissions ?? []
  const isOwner = me?.activeWorkspace?.systemKey === 'owner'
  const canRead = hasPermission(permissions, 'members:read')
  const canManage = hasPermission(permissions, 'members:manage')
  const canRoles = hasPermission(permissions, 'roles:read')
  const [search, setSearch] = useUrlSearchValue()
  const debounced = useDebouncedValue(search, 250)
  const cursor = useCursorStack()
  const modals = useMembersModalState()
  const query = useMembersQuery(
    { q: debounced || undefined, cursor: cursor.currentCursor, limit: 50 },
    canRead
  )
  const rolesQuery = useRolesQuery(canRoles)
  const mutations = useTeamMutations()
  const items = query.data?.items
  const memberFilters = useMemo(
    () =>
      buildMemberFilters(
        (rolesQuery.data ?? []).map((r) => r.name),
        items
      ),
    [rolesQuery.data, items]
  )

  if (meQuery.isPending) return <DataLoadingState rows={4} />
  if (!canRead) return <AccessDeniedState />

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-base font-semibold tracking-tight">Karyawan</h2>
          <p className="text-sm text-muted-foreground">
            Kelola akun karyawan, jabatan, dan izin khusus di tokomu.
          </p>
        </div>
        {canManage && (
          <PageHeaderButton onClick={() => modals.setOpen(true)}>Tambah Karyawan</PageHeaderButton>
        )}
      </div>
      <OwnerDataTable
        rows={items ?? []}
        getRowId={(member) => member.id}
        searchName="member-search"
        searchPlaceholder="Cari nama, email, kode, atau jabatan karyawan…"
        searchValue={search}
        onSearchValueChange={(v) => {
          setSearch(v)
          cursor.reset()
        }}
        matchesSearch={matchesMemberSearch}
        filters={memberFilters}
        sortOptions={MEMBER_SORTS}
        defaultSortBy="name"
        defaultSortDir="asc"
        columns={MEMBER_COLUMNS}
        hasActionsColumn={canManage}
        isLoading={query.isPending}
        isError={query.isError}
        onRetry={() => void query.refetch()}
        isRefreshing={query.isFetching && !query.isPending}
        onRefresh={() => void query.refetch()}
        emptyTitle="Belum ada karyawan tambahan"
        emptyDescription="Tambahkan kasir atau staf operasional."
        serverPagination={{
          hasPrevious: cursor.hasPrevious,
          hasMore: query.data?.hasMore ?? false,
          isLoading: query.isFetching,
          onPrevious: cursor.goPrevious,
          onNext: () => cursor.goNext(query.data?.nextCursor ?? null)
        }}
        renderHeader={(cols) => renderMemberHeader(cols, canManage)}
        renderRow={(member, visibleCols) => (
          <MemberTableRow
            member={member}
            visibleCols={visibleCols}
            canManage={canManage}
            canManageTarget={canManageTargetMember({
              member,
              actorUserId: me?.user.id ?? '',
              actorIsOwner: isOwner,
              actorPermissions: permissions
            })}
            onEdit={() => modals.setEditing(member)}
            onToggleActive={() =>
              mutations.updateMember.mutate({ memberId: member.id, isActive: !member.isActive })
            }
            onResetPass={() => modals.setResetTarget(member)}
            onDelete={() => modals.setDeleting(member)}
          />
        )}
      />
      <MemberDialogs
        {...modals}
        roles={rolesQuery.data ?? []}
        actorUserId={me?.user.id ?? ''}
        actorPermissions={permissions}
        actorIsOwner={isOwner}
        mutations={mutations}
      />
    </div>
  )
}
