'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import {
  OwnerDataTable,
  type OwnerTableColumnDef,
  type OwnerTableSortDef
} from '@/components/layout/owner-data-table'
import { TableStatusBadge } from '@/components/layout/owner-table-cells'
import { PageHeader } from '@/components/layout/page-header'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { TableCell, TableHead, TableRow } from '@/components/ui/table'
import { TableRowActions } from '@/components/ui/table-row-actions'
import {
  useCursorStack,
  useDebouncedValue,
  useUrlParamState,
  useUrlSearchValue
} from '@/hooks/use-table-state'
import { formatDateId, formatNumberId } from '@/shared/format'
import { ADMIN_USER_FILTERS } from '@/shared/monitoring-schemas'
import { useAdminUsersQuery } from '../hooks/use-admin-people'
import { storeSearchHref } from '../incident-links'
import type { AdminUserDto, AdminUserFilter } from '../types'
import { AdminGate } from './admin-gate'
import { TimeAgo } from './time-ago'
import { UserAccessDialog, type UserAccessTarget } from './user-access-dialog'

const FILTER_LABELS: Record<AdminUserFilter, string> = {
  all: 'Semua akun',
  active: 'Bisa masuk',
  blocked: 'Diblokir',
  unverified: 'Email belum diverifikasi'
}

const SORTS: readonly OwnerTableSortDef<AdminUserDto>[] = [
  {
    value: 'createdAt',
    label: 'Terbaru',
    compare: (a, b) => a.createdAt.localeCompare(b.createdAt)
  },
  { value: 'name', label: 'Nama', compare: (a, b) => a.name.localeCompare(b.name) },
  {
    value: 'lastActiveAt',
    label: 'Terakhir aktif',
    compare: (a, b) => (a.lastActiveAt ?? '').localeCompare(b.lastActiveAt ?? '')
  }
]

const COLUMNS: readonly OwnerTableColumnDef[] = [
  { id: 'stores', label: 'Toko' },
  { id: 'lastActiveAt', label: 'Terakhir aktif' },
  { id: 'status', label: 'Status' },
  { id: 'createdAt', label: 'Terdaftar' }
]

const matchesUser = (user: AdminUserDto, query: string) =>
  user.name.toLowerCase().includes(query) || user.email.toLowerCase().includes(query)

function describeStores(user: AdminUserDto): string {
  if (user.role === 'super_admin') return 'Admin platform'
  const parts = [
    user.ownedStoresCount > 0 ? `Pemilik ${formatNumberId(user.ownedStoresCount)} toko` : null,
    user.joinedStoresCount > 0 ? `Karyawan di ${formatNumberId(user.joinedStoresCount)} toko` : null
  ].filter(Boolean)
  return parts.length > 0 ? parts.join(' · ') : 'Belum punya toko'
}

function UserStatus({ user }: { user: AdminUserDto }) {
  if (user.blocked) return <TableStatusBadge tone="danger" label="Diblokir" />
  if (!user.emailVerified) return <TableStatusBadge tone="warn" label="Belum verifikasi" />
  return <TableStatusBadge tone="active" label="Aktif" />
}

function UserRow({
  user,
  visibleCols,
  onAccess,
  onOpenStores
}: {
  user: AdminUserDto
  visibleCols: Record<string, boolean>
  onAccess: (target: UserAccessTarget) => void
  onOpenStores: () => void
}) {
  const actions = [
    ...(user.ownedStoresCount > 0 ? [{ label: 'Lihat Toko', onSelect: onOpenStores }] : []),
    ...(user.role === 'super_admin'
      ? []
      : [
          user.blocked
            ? { label: 'Buka Blokir', onSelect: () => onAccess({ user, action: 'unblock' }) }
            : {
                label: 'Blokir Akun',
                variant: 'destructive' as const,
                onSelect: () => onAccess({ user, action: 'block' })
              }
        ])
  ]
  return (
    <TableRow>
      <TableCell>
        <span className="block font-medium text-foreground">{user.name}</span>
        <span className="block text-xs text-muted-foreground">{user.email}</span>
        {user.blockReason && (
          <span className="mt-0.5 block max-w-72 text-xs text-destructive">{user.blockReason}</span>
        )}
      </TableCell>
      {visibleCols.stores && (
        <TableCell className="text-sm text-muted-foreground">{describeStores(user)}</TableCell>
      )}
      {visibleCols.lastActiveAt && (
        <TableCell className="text-sm text-muted-foreground">
          {user.lastActiveAt ? <TimeAgo value={user.lastActiveAt} /> : 'Tidak ada sesi'}
        </TableCell>
      )}
      {visibleCols.status && (
        <TableCell>
          <UserStatus user={user} />
        </TableCell>
      )}
      {visibleCols.createdAt && (
        <TableCell className="text-sm text-muted-foreground">
          {formatDateId(user.createdAt)}
        </TableCell>
      )}
      <TableCell className="text-right">
        <TableRowActions rowLabel={user.name} moreActions={actions} />
      </TableCell>
    </TableRow>
  )
}

function StatusFilterField({
  value,
  onChange
}: {
  value: AdminUserFilter
  onChange: (next: AdminUserFilter) => void
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor="admin-user-status">Status akun</Label>
      <Select
        name="admin-user-status"
        value={value}
        onValueChange={(next) => onChange((next ?? 'all') as AdminUserFilter)}
      >
        <SelectTrigger id="admin-user-status" className="w-full">
          <SelectValue>{FILTER_LABELS[value]}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {ADMIN_USER_FILTERS.map((filter) => (
              <SelectItem key={filter} value={filter}>
                {FILTER_LABELS[filter]}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </div>
  )
}

function UsersTable() {
  const router = useRouter()
  const cursor = useCursorStack()
  const [search, setSearch] = useUrlSearchValue()
  const [status, setStatus] = useUrlParamState('status', 'all', ADMIN_USER_FILTERS)
  const debouncedSearch = useDebouncedValue(search, 250)
  const [target, setTarget] = useState<UserAccessTarget | null>(null)
  const query = useAdminUsersQuery({
    q: debouncedSearch.trim() || undefined,
    status,
    cursor: cursor.currentCursor,
    limit: 50
  })

  function changeStatus(next: AdminUserFilter) {
    setStatus(next)
    cursor.reset()
  }

  return (
    <>
      <OwnerDataTable
        rows={query.data?.items ?? []}
        getRowId={(user) => user.id}
        searchName="admin-user-search"
        searchPlaceholder="Cari nama atau email…"
        searchValue={search}
        onSearchValueChange={(next) => {
          setSearch(next)
          cursor.reset()
        }}
        matchesSearch={matchesUser}
        extraFilterContent={<StatusFilterField value={status} onChange={changeStatus} />}
        extraActiveFilterCount={status === 'all' ? 0 : 1}
        onResetExtraFilters={() => changeStatus('all')}
        sortOptions={SORTS}
        defaultSortBy="createdAt"
        defaultSortDir="desc"
        columns={COLUMNS}
        hasActionsColumn
        isLoading={query.isPending}
        isError={query.isError}
        onRetry={() => void query.refetch()}
        isRefreshing={query.isFetching && !query.isPending}
        onRefresh={() => void query.refetch()}
        emptyTitle="Tidak ada pengguna yang cocok"
        emptyDescription="Ubah pencarian atau status akun."
        serverPagination={{
          hasPrevious: cursor.hasPrevious,
          hasMore: query.data?.hasMore ?? false,
          isLoading: query.isFetching,
          onPrevious: cursor.goPrevious,
          onNext: () => cursor.goNext(query.data?.nextCursor ?? null)
        }}
        renderHeader={(visibleCols) => (
          <TableRow>
            <TableHead>Pengguna</TableHead>
            {visibleCols.stores && <TableHead>Toko</TableHead>}
            {visibleCols.lastActiveAt && <TableHead>Terakhir aktif</TableHead>}
            {visibleCols.status && <TableHead>Status</TableHead>}
            {visibleCols.createdAt && <TableHead>Terdaftar</TableHead>}
            <TableHead className="w-24 text-right">
              <span className="sr-only">Aksi</span>
            </TableHead>
          </TableRow>
        )}
        renderRow={(user, visibleCols) => (
          <UserRow
            user={user}
            visibleCols={visibleCols}
            onAccess={setTarget}
            onOpenStores={() => router.push(storeSearchHref(user.email))}
          />
        )}
      />
      <UserAccessDialog target={target} onClose={() => setTarget(null)} />
    </>
  )
}

export function UsersView() {
  return (
    <AdminGate>
      <div className="flex flex-col gap-8">
        <PageHeader
          title="Pengguna"
          description="Cari akun pemilik dan karyawan, lalu blokir akun yang disalahgunakan."
        />
        <UsersTable />
      </div>
    </AdminGate>
  )
}
