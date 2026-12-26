import 'server-only'
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  ServiceUnavailableError
} from '@/server/api/errors'
import { bumpModuleCache, requireActiveWorkspace, requireDb } from '@/server/api/module-helpers'
import { getCacheStore } from '@/server/cache'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import { getLogger } from '@/server/logging/logger'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import { runAutoWorkspaceScanSafe } from '@/server/modules/hitl/hitl.service'
import { markEntityNotificationsReadSafe } from '@/server/modules/notifications/notifications.service'
import {
  commitCustomerImportBatch,
  commitExpenseImportBatch,
  commitProductImportBatch
} from './imports-commit-mutations'
import { parseSpreadsheetMatrix } from './imports-file-parser'
import {
  validateCustomerMatrix,
  validateExpenseMatrix,
  validateProductMatrix,
  validateTransactionMatrix
} from './imports-row-validator'
import { commitTransactionImportBatch } from './imports-tx-commit'
import {
  findImportById,
  findWorkspaceTimezone,
  listActiveProductsForLookup
} from './imports.repository'
import { getWorkspaceImport } from './imports.service'
import type { DataImportDto } from './imports.types'

async function markPostImportDirtyFlag(
  workspaceId: string,
  bindings: RuntimeBindings
): Promise<void> {
  try {
    await getCacheStore(bindings.CACHE_KV, bindings).set(
      `ai:dirty:${workspaceId}`,
      { postImport: true, at: Date.now() },
      3600
    )
  } catch (error) {
    getLogger().warn({ err: error, workspaceId }, 'Gagal menulis flag ai:dirty pasca impor')
  }
}

async function finalizeCommittedImport(
  workspaceId: string,
  actorId: string,
  actorRole: string,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<void> {
  await markPostImportDirtyFlag(workspaceId, bindings)
  await runAutoWorkspaceScanSafe(workspaceId, bindings, {
    triggerType: 'post_import',
    triggeredBy: actorId,
    actorRole,
    requestId
  })
  await Promise.all([
    bumpModuleCache('imports', bindings),
    bumpModuleCache('catalog', bindings),
    bumpModuleCache('customers', bindings),
    bumpModuleCache('pos', bindings),
    bumpModuleCache('forecast', bindings)
  ])
}

export async function commitWorkspaceImport(
  actor: AuthActor,
  importId: string,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<DataImportDto> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  if (!bindings.R2_BUCKET) {
    throw new ServiceUnavailableError('Storage R2_BUCKET belum terkonfigurasi')
  }
  const row = await findImportById(db, workspace.workspaceId, importId)
  if (!row) {
    throw new NotFoundError('Riwayat impor tidak ditemukan')
  }
  if (row.status === 'committed') {
    throw new ConflictError('Berkas impor ini sudah pernah di-commit', 'IMPORT_ALREADY_COMMITTED')
  }
  if (row.status === 'failed') {
    throw new BadRequestError(
      'Berkas impor memiliki error validasi sehingga tidak bisa di-commit',
      'IMPORT_HAS_ERRORS'
    )
  }

  const obj = await bindings.R2_BUCKET.get(row.r2ObjectKey)
  if (!obj) {
    throw new NotFoundError('Objek berkas di R2 tidak ditemukan')
  }
  const bytes = new Uint8Array(await obj.arrayBuffer())
  const ext = row.originalFilename.toLowerCase().endsWith('.xlsx') ? 'xlsx' : 'csv'
  const entrySource = ext === 'xlsx' ? 'excel_import' : 'csv_import'
  const [matrix, timezone] = await Promise.all([
    parseSpreadsheetMatrix(ext, bytes),
    findWorkspaceTimezone(db, workspace.workspaceId)
  ])
  const now = new Date()

  if (row.importType === 'products') {
    await commitProductImportBatch(db, {
      importId,
      workspaceId: workspace.workspaceId,
      rows: validateProductMatrix(matrix).validRows,
      actorId: actor.userId,
      actorRole: workspace.roleSlug,
      requestId,
      now
    })
  } else if (row.importType === 'customers') {
    await commitCustomerImportBatch(db, {
      importId,
      workspaceId: workspace.workspaceId,
      rows: validateCustomerMatrix(matrix).validRows,
      actorId: actor.userId,
      actorRole: workspace.roleSlug,
      requestId,
      now
    })
  } else if (row.importType === 'expenses') {
    await commitExpenseImportBatch(db, {
      importId,
      workspaceId: workspace.workspaceId,
      entrySource,
      rows: validateExpenseMatrix(matrix).validRows,
      actorId: actor.userId,
      actorRole: workspace.roleSlug,
      requestId,
      now
    })
  } else {
    const parsed = validateTransactionMatrix(matrix, timezone)
    const catalogProducts = await listActiveProductsForLookup(db, workspace.workspaceId)
    const bySku = new Map(
      catalogProducts.filter((p) => p.sku).map((p) => [p.sku!.toUpperCase(), p])
    )
    const byName = new Map(catalogProducts.map((p) => [p.name.trim().toLowerCase(), p]))
    const resolvedRows = parsed.validRows.map((txRow) => {
      const match =
        bySku.get(txRow.productNameOrSku.toUpperCase()) ??
        byName.get(txRow.productNameOrSku.toLowerCase())
      if (!match) {
        throw new BadRequestError(
          `Produk "${txRow.productNameOrSku}" tidak ditemukan di katalog toko`,
          'IMPORT_PRODUCT_NOT_FOUND'
        )
      }
      return {
        ...txRow,
        productId: match.id,
        productName: match.name,
        unitCostIdr: match.costPriceIdr
      }
    })
    await commitTransactionImportBatch(db, {
      importId,
      workspaceId: workspace.workspaceId,
      entrySource,
      rows: resolvedRows,
      actorId: actor.userId,
      actorRole: workspace.roleSlug,
      requestId,
      now
    })
  }

  await finalizeCommittedImport(
    workspace.workspaceId,
    actor.userId,
    workspace.roleSlug,
    bindings,
    requestId
  )
  await markEntityNotificationsReadSafe(
    actor,
    { entityType: 'data_import', entityId: importId },
    bindings
  )
  return getWorkspaceImport(actor, importId, bindings)
}
