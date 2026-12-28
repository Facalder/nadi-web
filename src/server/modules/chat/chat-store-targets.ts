import 'server-only'
import type { AppDatabase } from '@/server/db/client'
import { listCategoriesWithCounts } from '@/server/modules/catalog/catalog-category-queries'
import { listOptionGroupRows } from '@/server/modules/catalog/catalog-option-queries'
import { listPurchaseOrdersCursor } from '@/server/modules/catalog/catalog-po-queries'
import { listShiftsCursor } from '@/server/modules/pos/pos-shift-queries'
import { getDefaultCategory } from '@/shared/constants'
import type { PurchaseOrderStatus } from '@/shared/enums'
import { formatIdr } from '@/shared/format'
import { hasPermission, type Permission } from '@/shared/permissions'
import type { StoreOperation } from '@/shared/store-operation'

export type StoreTarget = { id: string; label: string; name: string }

export type StoreLookup = {
  db: AppDatabase
  workspaceId: string
  userId: string
  permissions: readonly Permission[]
}

const PO_SOURCE_STATUSES: Partial<Record<StoreOperation, readonly PurchaseOrderStatus[]>> = {
  po_issue: ['draft'],
  po_receive: ['issued'],
  po_cancel: ['draft', 'issued'],
  po_delete: ['draft', 'issued', 'cancelled']
}

function matchByName(items: StoreTarget[], target: string): StoreTarget[] {
  const key = target.trim().toLowerCase()
  const exact = items.filter((item) => item.name.toLowerCase() === key)
  if (exact.length > 0) return exact
  return items.filter((item) => item.name.toLowerCase().includes(key))
}

async function findOpenShifts({ db, workspaceId, userId, permissions }: StoreLookup) {
  const managesOthers =
    hasPermission(permissions, 'pos:void') || hasPermission(permissions, 'cashflow:manage')
  const rows = await listShiftsCursor(db, {
    workspaceId,
    status: 'open',
    openedBy: managesOthers ? undefined : userId,
    limit: 10
  })
  const own = rows.filter((row) => row.openedBy === userId)
  return (own.length > 0 ? own : rows).map((row) => {
    const label = `shift modal ${formatIdr(row.openingCashIdr)}`
    return { id: row.id, label, name: label }
  })
}

async function findPurchaseOrders(
  { db, workspaceId }: StoreLookup,
  statuses: readonly PurchaseOrderStatus[],
  target: string
) {
  const rows = await listPurchaseOrdersCursor(db, { workspaceId, limit: 100 })
  const key = target.trim().toLowerCase()
  return rows
    .filter((row) => statuses.includes(row.status))
    .filter((row) => `${row.poNumber} ${row.supplierName}`.toLowerCase().includes(key))
    .map((row) => ({
      id: row.id,
      label: `${row.poNumber} ${row.supplierName} (${formatIdr(row.totalIdr)})`,
      name: row.poNumber
    }))
}

export async function findStoreTargets(
  lookup: StoreLookup,
  operation: StoreOperation,
  target: string
): Promise<StoreTarget[]> {
  if (operation === 'shift_close') return findOpenShifts(lookup)
  const statuses = PO_SOURCE_STATUSES[operation]
  if (statuses) return findPurchaseOrders(lookup, statuses, target)
  if (operation === 'option_group_delete') {
    const groups = await listOptionGroupRows(lookup.db, lookup.workspaceId)
    return matchByName(
      groups.map((group) => ({ id: group.id, label: group.name, name: group.name })),
      target
    )
  }
  const categories = await listCategoriesWithCounts(lookup.db, lookup.workspaceId)
  return matchByName(
    categories
      .filter((item) => item.name !== getDefaultCategory(item.itemType))
      .map((item) => ({ id: item.id, label: item.name, name: item.name })),
    target
  )
}
