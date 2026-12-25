import 'server-only'
import { and, eq, isNotNull, isNull } from 'drizzle-orm'
import { NotFoundError } from '@/server/api/errors'
import { cashflowEntries, customers, dataImports, mediaAssets } from '@/server/db/schema'
import { assertNoActiveRow, type TrashEntityHandler } from './trash-shared'

type OpsTrashKey = 'customer' | 'cashflow_entry' | 'data_import' | 'media_asset'

export const TRASH_OPS_HANDLERS: Record<OpsTrashKey, TrashEntityHandler> = {
  customer: {
    cacheNamespace: () => 'customers',
    validateRestore: async (db, workspaceId, entityId) => {
      const rows = await db
        .select({ id: customers.id, maskCode: customers.maskCode, phone: customers.phone })
        .from(customers)
        .where(
          and(
            eq(customers.id, entityId),
            eq(customers.workspaceId, workspaceId),
            isNotNull(customers.deletedAt)
          )
        )
        .limit(1)
      const row = rows[0]
      if (!row) {
        throw new NotFoundError('Pelanggan di sampah tidak ditemukan')
      }
      await assertNoActiveRow(
        db
          .select({ id: customers.id })
          .from(customers)
          .where(
            and(
              eq(customers.workspaceId, workspaceId),
              eq(customers.maskCode, row.maskCode),
              isNull(customers.deletedAt)
            )
          )
          .limit(1),
        'Kode mask pelanggan sudah digunakan oleh pelanggan aktif lain'
      )
      if (row.phone) {
        await assertNoActiveRow(
          db
            .select({ id: customers.id })
            .from(customers)
            .where(
              and(
                eq(customers.workspaceId, workspaceId),
                eq(customers.phone, row.phone),
                isNull(customers.deletedAt)
              )
            )
            .limit(1),
          'Nomor telepon pelanggan sudah dipakai oleh pelanggan aktif lain'
        )
      }
    },
    buildRestore: (db, workspaceId, entityId, now) =>
      db
        .update(customers)
        .set({ deletedAt: null, deletedBy: null, updatedAt: now })
        .where(and(eq(customers.id, entityId), eq(customers.workspaceId, workspaceId))),
    canPurge: async () => true,
    buildHardDelete: (db, workspaceId, entityId) =>
      db
        .delete(customers)
        .where(
          and(
            eq(customers.id, entityId),
            eq(customers.workspaceId, workspaceId),
            isNotNull(customers.deletedAt)
          )
        )
  },
  cashflow_entry: {
    cacheNamespace: () => 'pos',
    validateRestore: async (db, workspaceId, entityId) => {
      const rows = await db
        .select({ id: cashflowEntries.id })
        .from(cashflowEntries)
        .where(
          and(
            eq(cashflowEntries.id, entityId),
            eq(cashflowEntries.workspaceId, workspaceId),
            isNotNull(cashflowEntries.deletedAt)
          )
        )
        .limit(1)
      if (!rows[0]) {
        throw new NotFoundError('Catatan kas di sampah tidak ditemukan')
      }
    },
    buildRestore: (db, workspaceId, entityId, now) =>
      db
        .update(cashflowEntries)
        .set({ deletedAt: null, deletedBy: null, updatedAt: now })
        .where(and(eq(cashflowEntries.id, entityId), eq(cashflowEntries.workspaceId, workspaceId))),
    canPurge: async () => true,
    buildHardDelete: (db, workspaceId, entityId) =>
      db
        .delete(cashflowEntries)
        .where(
          and(
            eq(cashflowEntries.id, entityId),
            eq(cashflowEntries.workspaceId, workspaceId),
            isNotNull(cashflowEntries.deletedAt)
          )
        )
  },
  data_import: {
    cacheNamespace: () => 'imports',
    validateRestore: async (db, workspaceId, entityId) => {
      const rows = await db
        .select({ id: dataImports.id, r2ObjectKey: dataImports.r2ObjectKey })
        .from(dataImports)
        .where(
          and(
            eq(dataImports.id, entityId),
            eq(dataImports.workspaceId, workspaceId),
            isNotNull(dataImports.deletedAt)
          )
        )
        .limit(1)
      const row = rows[0]
      if (!row) {
        throw new NotFoundError('Riwayat impor di sampah tidak ditemukan')
      }
      await assertNoActiveRow(
        db
          .select({ id: dataImports.id })
          .from(dataImports)
          .where(and(eq(dataImports.r2ObjectKey, row.r2ObjectKey), isNull(dataImports.deletedAt)))
          .limit(1),
        'Berkas impor sudah dipulihkan sebelumnya'
      )
    },
    buildRestore: (db, workspaceId, entityId, now) =>
      db
        .update(dataImports)
        .set({ deletedAt: null, deletedBy: null, updatedAt: now })
        .where(and(eq(dataImports.id, entityId), eq(dataImports.workspaceId, workspaceId))),
    canPurge: async () => true,
    buildHardDelete: (db, workspaceId, entityId) =>
      db
        .delete(dataImports)
        .where(
          and(
            eq(dataImports.id, entityId),
            eq(dataImports.workspaceId, workspaceId),
            isNotNull(dataImports.deletedAt)
          )
        ),
    extractR2Key: async (db, workspaceId, entityId, snapshotJson) => {
      const rows = await db
        .select({ r2ObjectKey: dataImports.r2ObjectKey })
        .from(dataImports)
        .where(and(eq(dataImports.id, entityId), eq(dataImports.workspaceId, workspaceId)))
        .limit(1)
      if (rows[0]?.r2ObjectKey) {
        return rows[0].r2ObjectKey
      }
      try {
        const parsed = JSON.parse(snapshotJson) as { r2ObjectKey?: unknown }
        return typeof parsed.r2ObjectKey === 'string' ? parsed.r2ObjectKey : null
      } catch {
        return null
      }
    }
  },
  media_asset: {
    cacheNamespace: () => 'media',
    validateRestore: async (db, workspaceId, entityId) => {
      const rows = await db
        .select({ id: mediaAssets.id, r2Key: mediaAssets.r2Key })
        .from(mediaAssets)
        .where(
          and(
            eq(mediaAssets.id, entityId),
            eq(mediaAssets.workspaceId, workspaceId),
            isNotNull(mediaAssets.deletedAt)
          )
        )
        .limit(1)
      const row = rows[0]
      if (!row) {
        throw new NotFoundError('Berkas media di sampah tidak ditemukan')
      }
      await assertNoActiveRow(
        db
          .select({ id: mediaAssets.id })
          .from(mediaAssets)
          .where(and(eq(mediaAssets.r2Key, row.r2Key), isNull(mediaAssets.deletedAt)))
          .limit(1),
        'Berkas media sudah dipulihkan sebelumnya'
      )
    },
    buildRestore: (db, workspaceId, entityId, now) =>
      db
        .update(mediaAssets)
        .set({ deletedAt: null, deletedBy: null, updatedAt: now })
        .where(and(eq(mediaAssets.id, entityId), eq(mediaAssets.workspaceId, workspaceId))),
    canPurge: async () => true,
    buildHardDelete: (db, workspaceId, entityId) =>
      db
        .delete(mediaAssets)
        .where(
          and(
            eq(mediaAssets.id, entityId),
            eq(mediaAssets.workspaceId, workspaceId),
            isNotNull(mediaAssets.deletedAt)
          )
        ),
    extractR2Key: async (db, workspaceId, entityId, snapshotJson) => {
      const rows = await db
        .select({ r2Key: mediaAssets.r2Key })
        .from(mediaAssets)
        .where(and(eq(mediaAssets.id, entityId), eq(mediaAssets.workspaceId, workspaceId)))
        .limit(1)
      if (rows[0]?.r2Key) {
        return rows[0].r2Key
      }
      try {
        const parsed = JSON.parse(snapshotJson) as { r2Key?: unknown }
        return typeof parsed.r2Key === 'string' ? parsed.r2Key : null
      } catch {
        return null
      }
    }
  }
}
