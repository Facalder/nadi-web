import 'server-only'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AppDatabase } from '@/server/db/client'
import { resolveWorkspaceAccess } from '@/server/modules/auth/auth.service'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import {
  closeWorkspaceShift,
  listWorkspaceShifts,
  openWorkspaceShift
} from '@/server/modules/pos/pos-shifts.service'
import { formatIdr } from '@/shared/format'
import { hasPermission } from '@/shared/permissions'

export type ShiftWorkflowAction = 'open_shift' | 'close_shift'

export function isShiftWorkflowAction(actionType: string): actionType is ShiftWorkflowAction {
  return actionType === 'open_shift' || actionType === 'close_shift'
}

export async function runShiftWorkflowAction(params: {
  db: AppDatabase
  bindings: RuntimeBindings
  workspaceId: string
  userId: string
  actionType: ShiftWorkflowAction
  openingCashIdr: number
  requestId?: string
}): Promise<string> {
  const { db, bindings, userId, requestId } = params
  const access = await resolveWorkspaceAccess({ db, userId, workspaceId: params.workspaceId })
  if (!access || !hasPermission(access.effectivePermissions, 'pos:shift')) {
    return 'Shift tidak diubah: pembuat alur ini tidak lagi memiliki izin mengelola shift kasir.'
  }
  const identity: Pick<AuthActor, 'userId' | 'workspace'> = { userId, workspace: access }
  const actor = identity as AuthActor
  const opening = params.actionType === 'open_shift'
  const open = await listWorkspaceShifts(
    actor,
    { status: 'open', limit: 50, ...(opening ? { mine: 'true' as const } : {}) },
    bindings
  )
  if (opening) {
    if (open.items.length > 0) return 'Shift kasir sudah terbuka, tidak membuka shift baru.'
    await openWorkspaceShift(
      actor,
      { openingCashIdr: params.openingCashIdr, notes: 'Dibuka otomatis.' },
      bindings,
      requestId
    )
    return `Shift kasir dibuka otomatis dengan modal awal ${formatIdr(params.openingCashIdr)}.`
  }
  if (open.items.length === 0) return 'Tidak ada shift kasir yang terbuka untuk ditutup.'
  for (const shift of open.items) {
    await closeWorkspaceShift(
      actor,
      shift.id,
      { actualCashIdr: null, notes: 'Ditutup otomatis. Uang fisik belum dihitung.' },
      bindings,
      requestId
    )
  }
  return `${open.items.length} shift kasir ditutup otomatis. Uang fisik belum dihitung.`
}
