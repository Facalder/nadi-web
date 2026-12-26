import 'server-only'
import { and, count, eq, isNotNull, isNull } from 'drizzle-orm'
import { ConflictError, NotFoundError } from '@/server/api/errors'
import {
  posTransactionItems,
  products,
  promos,
  purchaseOrderItems,
  purchaseOrders,
  stockMovements,
  suppliers
} from '@/server/db/schema'
import { assertNoActiveRow, hasNoRefs, type TrashEntityHandler } from './trash-shared'

type CatalogTrashKey = 'product' | 'supplier' | 'promo' | 'purchase_order'

export const TRASH_CATALOG_HANDLERS: Record<CatalogTrashKey, TrashEntityHandler> = {
  product: {
    cacheNamespace: () => 'catalog',
    validateRestore: async (db, workspaceId, entityId) => {
      const rows = await db
        .select({ id: products.id, sku: products.sku, imageUrl: products.imageUrl })
        .from(products)
        .where(
          and(
            eq(products.id, entityId),
            eq(products.workspaceId, workspaceId),
            isNotNull(products.deletedAt)
          )
        )
        .limit(1)
      const row = rows[0]
      if (!row) {
        throw new NotFoundError('Produk di sampah tidak ditemukan')
      }
      if (row.sku) {
        await assertNoActiveRow(
          db
            .select({ id: products.id })
            .from(products)
            .where(
              and(
                eq(products.workspaceId, workspaceId),
                eq(products.sku, row.sku),
                isNull(products.deletedAt)
              )
            )
            .limit(1),
          'SKU produk sudah digunakan oleh produk aktif lain'
        )
      }
      if (row.imageUrl) {
        await assertNoActiveRow(
          db
            .select({ id: products.id })
            .from(products)
            .where(
              and(
                eq(products.workspaceId, workspaceId),
                eq(products.imageUrl, row.imageUrl),
                isNull(products.deletedAt)
              )
            )
            .limit(1),
          'Foto produk ini sudah dipakai produk aktif lain'
        )
      }
    },
    buildRestore: (db, workspaceId, entityId, now) =>
      db
        .update(products)
        .set({ deletedAt: null, deletedBy: null, updatedAt: now })
        .where(and(eq(products.id, entityId), eq(products.workspaceId, workspaceId))),
    canPurge: async (db, workspaceId, entityId) => {
      const [txRefs, poRefs, stockRefs] = await Promise.all([
        hasNoRefs(
          db
            .select({ total: count() })
            .from(posTransactionItems)
            .where(
              and(
                eq(posTransactionItems.workspaceId, workspaceId),
                eq(posTransactionItems.productId, entityId)
              )
            )
        ),
        hasNoRefs(
          db
            .select({ total: count() })
            .from(purchaseOrderItems)
            .where(
              and(
                eq(purchaseOrderItems.workspaceId, workspaceId),
                eq(purchaseOrderItems.productId, entityId)
              )
            )
        ),
        hasNoRefs(
          db
            .select({ total: count() })
            .from(stockMovements)
            .where(
              and(
                eq(stockMovements.workspaceId, workspaceId),
                eq(stockMovements.productId, entityId)
              )
            )
        )
      ])
      return txRefs && poRefs && stockRefs
    },
    buildHardDelete: (db, workspaceId, entityId) =>
      db
        .delete(products)
        .where(
          and(
            eq(products.id, entityId),
            eq(products.workspaceId, workspaceId),
            isNotNull(products.deletedAt)
          )
        )
  },
  supplier: {
    cacheNamespace: () => 'catalog',
    validateRestore: async (db, workspaceId, entityId) => {
      const rows = await db
        .select({ id: suppliers.id })
        .from(suppliers)
        .where(
          and(
            eq(suppliers.id, entityId),
            eq(suppliers.workspaceId, workspaceId),
            isNotNull(suppliers.deletedAt)
          )
        )
        .limit(1)
      if (!rows[0]) {
        throw new NotFoundError('Pemasok di sampah tidak ditemukan')
      }
    },
    buildRestore: (db, workspaceId, entityId, now) =>
      db
        .update(suppliers)
        .set({ deletedAt: null, deletedBy: null, updatedAt: now })
        .where(and(eq(suppliers.id, entityId), eq(suppliers.workspaceId, workspaceId))),
    canPurge: async (db, workspaceId, entityId) =>
      hasNoRefs(
        db
          .select({ total: count() })
          .from(purchaseOrders)
          .where(
            and(
              eq(purchaseOrders.workspaceId, workspaceId),
              eq(purchaseOrders.supplierId, entityId)
            )
          )
      ),
    buildHardDelete: (db, workspaceId, entityId) =>
      db
        .delete(suppliers)
        .where(
          and(
            eq(suppliers.id, entityId),
            eq(suppliers.workspaceId, workspaceId),
            isNotNull(suppliers.deletedAt)
          )
        )
  },
  promo: {
    cacheNamespace: () => 'catalog',
    validateRestore: async (db, workspaceId, entityId) => {
      const rows = await db
        .select({ id: promos.id, code: promos.code })
        .from(promos)
        .where(
          and(
            eq(promos.id, entityId),
            eq(promos.workspaceId, workspaceId),
            isNotNull(promos.deletedAt)
          )
        )
        .limit(1)
      const row = rows[0]
      if (!row) {
        throw new NotFoundError('Promo di sampah tidak ditemukan')
      }
      await assertNoActiveRow(
        db
          .select({ id: promos.id })
          .from(promos)
          .where(
            and(
              eq(promos.workspaceId, workspaceId),
              eq(promos.code, row.code),
              isNull(promos.deletedAt)
            )
          )
          .limit(1),
        'Kode promo sudah dipakai oleh promo aktif lain'
      )
    },
    buildRestore: (db, workspaceId, entityId, now) =>
      db
        .update(promos)
        .set({ deletedAt: null, deletedBy: null, updatedAt: now })
        .where(and(eq(promos.id, entityId), eq(promos.workspaceId, workspaceId))),
    canPurge: async () => true,
    buildHardDelete: (db, workspaceId, entityId) =>
      db
        .delete(promos)
        .where(
          and(
            eq(promos.id, entityId),
            eq(promos.workspaceId, workspaceId),
            isNotNull(promos.deletedAt)
          )
        )
  },
  purchase_order: {
    cacheNamespace: () => 'catalog',
    validateRestore: async (db, workspaceId, entityId) => {
      const rows = await db
        .select({
          id: purchaseOrders.id,
          poNumber: purchaseOrders.poNumber,
          supplierId: purchaseOrders.supplierId
        })
        .from(purchaseOrders)
        .where(
          and(
            eq(purchaseOrders.id, entityId),
            eq(purchaseOrders.workspaceId, workspaceId),
            isNotNull(purchaseOrders.deletedAt)
          )
        )
        .limit(1)
      const row = rows[0]
      if (!row) {
        throw new NotFoundError('Belanja stok di sampah tidak ditemukan')
      }
      const activeSupplier = await db
        .select({ id: suppliers.id })
        .from(suppliers)
        .where(
          and(
            eq(suppliers.id, row.supplierId),
            eq(suppliers.workspaceId, workspaceId),
            isNull(suppliers.deletedAt)
          )
        )
        .limit(1)
      if (!activeSupplier[0]) {
        throw new ConflictError(
          'Pemasok terkait sudah dihapus; pulihkan pemasok dahulu',
          'RESTORE_CONFLICT'
        )
      }
      await assertNoActiveRow(
        db
          .select({ id: purchaseOrders.id })
          .from(purchaseOrders)
          .where(
            and(
              eq(purchaseOrders.workspaceId, workspaceId),
              eq(purchaseOrders.poNumber, row.poNumber),
              isNull(purchaseOrders.deletedAt)
            )
          )
          .limit(1),
        'Nomor belanja stok sudah digunakan oleh catatan aktif lain'
      )
    },
    buildRestore: (db, workspaceId, entityId, now) =>
      db
        .update(purchaseOrders)
        .set({ deletedAt: null, deletedBy: null, updatedAt: now })
        .where(and(eq(purchaseOrders.id, entityId), eq(purchaseOrders.workspaceId, workspaceId))),
    canPurge: async () => true,
    buildHardDelete: (db, workspaceId, entityId) =>
      db
        .delete(purchaseOrders)
        .where(
          and(
            eq(purchaseOrders.id, entityId),
            eq(purchaseOrders.workspaceId, workspaceId),
            isNotNull(purchaseOrders.deletedAt)
          )
        )
  }
}
