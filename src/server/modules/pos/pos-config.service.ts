import 'server-only'
import { NotFoundError } from '@/server/api/errors'
import { requireActiveWorkspace, requireDb } from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import type { PosChargeRates } from '@/shared/pos-totals'
import { findWorkspaceChargeRates } from './pos-queries'

export async function getWorkspacePosConfig(
  actor: AuthActor,
  bindings: RuntimeBindings
): Promise<PosChargeRates> {
  const { workspaceId } = requireActiveWorkspace(actor)
  const rates = await findWorkspaceChargeRates(requireDb(bindings), workspaceId)
  if (!rates) {
    throw new NotFoundError('Toko tidak ditemukan')
  }
  return rates
}
