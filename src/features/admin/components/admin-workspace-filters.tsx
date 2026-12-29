'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import {
  BUSINESS_TYPES,
  WORKSPACE_STATUSES,
  type BusinessType,
  type WorkspaceStatus
} from '@/shared/enums'
import { BUSINESS_TYPE_LABELS, WORKSPACE_STATUS_LABELS } from '@/shared/format'
import { ADMIN_STUCK_FILTERS, type AdminStuckFilter } from '@/shared/platform-schemas'

const STUCK_FILTER_LABELS: Record<AdminStuckFilter, string> = {
  all: 'Semua toko',
  any: 'Bermasalah',
  empty_catalog: 'Katalog kosong >3 hari',
  high_void: 'Rasio batal tinggi'
}

export function useAdminWorkspaceFilterState(onResetCursor: () => void) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const rawStatus = searchParams.get('status')
  const statusFilter: WorkspaceStatus | 'all' = WORKSPACE_STATUSES.includes(
    rawStatus as WorkspaceStatus
  )
    ? (rawStatus as WorkspaceStatus)
    : 'all'
  const rawType = searchParams.get('jenis')
  const businessTypeFilter: BusinessType | 'all' = BUSINESS_TYPES.includes(rawType as BusinessType)
    ? (rawType as BusinessType)
    : 'all'
  const rawStuck = searchParams.get('masalah')
  const stuckFilter: AdminStuckFilter = ADMIN_STUCK_FILTERS.includes(rawStuck as AdminStuckFilter)
    ? (rawStuck as AdminStuckFilter)
    : 'all'

  function updateFilterParams(next: {
    status?: WorkspaceStatus | 'all'
    businessType?: BusinessType | 'all'
    stuck?: AdminStuckFilter
  }) {
    const params = new URLSearchParams(searchParams.toString())
    const nextStatus = next.status ?? statusFilter
    const nextType = next.businessType ?? businessTypeFilter
    const nextStuck = next.stuck ?? stuckFilter
    if (nextStatus === 'all') params.delete('status')
    else params.set('status', nextStatus)
    if (nextType === 'all') params.delete('jenis')
    else params.set('jenis', nextType)
    if (nextStuck === 'all') params.delete('masalah')
    else params.set('masalah', nextStuck)
    onResetCursor()
    const query = params.toString()
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false })
  }

  const activeFilterCount =
    (statusFilter !== 'all' ? 1 : 0) +
    (businessTypeFilter !== 'all' ? 1 : 0) +
    (stuckFilter !== 'all' ? 1 : 0)

  return {
    statusFilter,
    businessTypeFilter,
    stuckFilter,
    activeFilterCount,
    updateFilterParams
  }
}

export function AdminWorkspaceFilterFields({
  statusFilter,
  businessTypeFilter,
  stuckFilter,
  onChange
}: {
  statusFilter: WorkspaceStatus | 'all'
  businessTypeFilter: BusinessType | 'all'
  stuckFilter: AdminStuckFilter
  onChange: (next: {
    status?: WorkspaceStatus | 'all'
    businessType?: BusinessType | 'all'
    stuck?: AdminStuckFilter
  }) => void
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="admin-filter-status">Status Toko</Label>
        <Select
          value={statusFilter}
          onValueChange={(next) => onChange({ status: (next ?? 'all') as WorkspaceStatus | 'all' })}
        >
          <SelectTrigger id="admin-filter-status" className="w-full">
            <SelectValue placeholder="Pilih status…" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="all">Semua status</SelectItem>
              {WORKSPACE_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {WORKSPACE_STATUS_LABELS[s]}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="admin-filter-business">Jenis Usaha</Label>
        <Select
          value={businessTypeFilter}
          onValueChange={(next) =>
            onChange({ businessType: (next ?? 'all') as BusinessType | 'all' })
          }
        >
          <SelectTrigger id="admin-filter-business" className="w-full">
            <SelectValue placeholder="Pilih jenis usaha…" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="all">Semua jenis usaha</SelectItem>
              {BUSINESS_TYPES.map((t) => (
                <SelectItem key={t} value={t}>
                  {BUSINESS_TYPE_LABELS[t]}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="admin-filter-stuck">Kondisi Toko</Label>
        <Select
          value={stuckFilter}
          onValueChange={(next) => onChange({ stuck: (next ?? 'all') as AdminStuckFilter })}
        >
          <SelectTrigger id="admin-filter-stuck" className="w-full">
            <SelectValue placeholder="Pilih kondisi…" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {ADMIN_STUCK_FILTERS.map((f) => (
                <SelectItem key={f} value={f}>
                  {STUCK_FILTER_LABELS[f]}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>
    </div>
  )
}
