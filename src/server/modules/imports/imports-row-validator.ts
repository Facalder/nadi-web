import 'server-only'
import { formatBusinessDate } from '@/server/api/module-helpers'
import { getDefaultCategory } from '@/shared/constants'
import {
  CASHFLOW_CATEGORIES,
  POS_PAYMENT_METHODS,
  PRODUCT_UNITS,
  type CashflowCategory,
  type ImportType,
  type PosPaymentMethod,
  type ProductUnit
} from '@/shared/enums'
import { normalizePhoneNumber } from '@/shared/phone'
import type {
  ImportRowError,
  ParsedCustomerRow,
  ParsedExpenseRow,
  ParsedProductRow,
  ParsedTransactionRow
} from './imports.types'

type ValidationResult<T> = {
  totalRows: number
  validRows: T[]
  errors: ImportRowError[]
}

function buildColIndex(headerRow: string[]): Map<string, number> {
  const map = new Map<string, number>()
  headerRow.forEach((raw, idx) => {
    map.set(raw.trim().toLowerCase().replaceAll(' ', '_'), idx)
  })
  return map
}

function cell(row: string[], cols: Map<string, number>, ...aliases: string[]): string {
  for (const alias of aliases) {
    const idx = cols.get(alias)
    if (idx !== undefined) {
      return (row[idx] ?? '').trim()
    }
  }
  return ''
}

function parseIntNonNeg(raw: string, fallback = 0): number | null {
  if (!raw) {
    return fallback
  }
  const cleaned = raw.replaceAll('.', '').replaceAll(',', '')
  const parsed = Number(cleaned)
  if (!Number.isInteger(parsed) || parsed < 0) {
    return null
  }
  return parsed
}

function parseDateIsoJakarta(raw: string): Date | null {
  if (!raw) {
    return null
  }
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? `${raw}T12:00:00+07:00` : raw
  const date = new Date(normalized)
  return Number.isNaN(date.getTime()) ? null : date
}

export function validateProductMatrix(matrix: string[][]): ValidationResult<ParsedProductRow> {
  if (matrix.length < 2) {
    return {
      totalRows: 0,
      validRows: [],
      errors: [{ row: 1, message: 'Berkas tidak memiliki baris data' }]
    }
  }
  const cols = buildColIndex(matrix[0])
  const validRows: ParsedProductRow[] = []
  const errors: ImportRowError[] = []

  for (let i = 1; i < matrix.length; i += 1) {
    const r = matrix[i]
    const rowNo = i + 1
    const name = cell(r, cols, 'nama', 'name', 'nama_produk')
    const sellPrice = parseIntNonNeg(cell(r, cols, 'harga_jual', 'sell_price', 'harga'), -1)
    const costPrice = parseIntNonNeg(cell(r, cols, 'hpp', 'cost_price'), 0)
    const stockQty = parseIntNonNeg(cell(r, cols, 'stok', 'stock_qty'), 0)
    const minStock = parseIntNonNeg(cell(r, cols, 'min_stok', 'min_stock'), 0)
    if (
      name.length < 2 ||
      sellPrice === null ||
      sellPrice < 0 ||
      costPrice === null ||
      stockQty === null ||
      minStock === null
    ) {
      errors.push({ row: rowNo, message: 'Nama produk atau angka harga/stok tidak valid' })
      continue
    }
    const rawUnit = cell(r, cols, 'satuan', 'unit').toLowerCase()
    const unit: ProductUnit = PRODUCT_UNITS.includes(rawUnit as ProductUnit)
      ? (rawUnit as ProductUnit)
      : 'pcs'
    const skuRaw = cell(r, cols, 'sku').toUpperCase()
    const itemType =
      cell(r, cols, 'tipe', 'item_type') === 'raw_material' ? 'raw_material' : 'finished_good'
    validRows.push({
      sku: skuRaw || null,
      name,
      category: cell(r, cols, 'kategori', 'category') || getDefaultCategory(itemType),
      itemType,
      unit,
      requiresKitchen: cell(r, cols, 'dapur', 'requires_kitchen').toLowerCase() === 'true',
      sellPriceIdr: sellPrice,
      costPriceIdr: costPrice,
      stockQty,
      minStockThreshold: minStock
    })
  }
  return { totalRows: matrix.length - 1, validRows, errors }
}

export function validateCustomerMatrix(matrix: string[][]): ValidationResult<ParsedCustomerRow> {
  if (matrix.length < 2) {
    return {
      totalRows: 0,
      validRows: [],
      errors: [{ row: 1, message: 'Berkas tidak memiliki baris data' }]
    }
  }
  const cols = buildColIndex(matrix[0])
  const validRows: ParsedCustomerRow[] = []
  const errors: ImportRowError[] = []

  for (let i = 1; i < matrix.length; i += 1) {
    const r = matrix[i]
    const rowNo = i + 1
    const fullName = cell(r, cols, 'nama', 'full_name', 'name')
    if (fullName.length < 2) {
      errors.push({ row: rowNo, message: 'Nama pelanggan wajib diisi minimal 2 karakter' })
      continue
    }
    validRows.push({
      fullName,
      phone: normalizePhoneNumber(cell(r, cols, 'telepon', 'phone', 'hp')),
      email: cell(r, cols, 'email').toLowerCase() || null,
      address: cell(r, cols, 'alamat', 'address') || null
    })
  }
  return { totalRows: matrix.length - 1, validRows, errors }
}

export function validateExpenseMatrix(matrix: string[][]): ValidationResult<ParsedExpenseRow> {
  if (matrix.length < 2) {
    return {
      totalRows: 0,
      validRows: [],
      errors: [{ row: 1, message: 'Berkas tidak memiliki baris data' }]
    }
  }
  const cols = buildColIndex(matrix[0])
  const validRows: ParsedExpenseRow[] = []
  const errors: ImportRowError[] = []

  for (let i = 1; i < matrix.length; i += 1) {
    const r = matrix[i]
    const rowNo = i + 1
    const occurredAt = parseDateIsoJakarta(cell(r, cols, 'tanggal', 'occurred_at', 'date'))
    const description = cell(r, cols, 'deskripsi', 'description', 'keterangan')
    const amountIdr = parseIntNonNeg(cell(r, cols, 'nominal', 'amount_idr', 'jumlah'), -1)
    if (!occurredAt || description.length < 2 || amountIdr === null || amountIdr <= 0) {
      errors.push({
        row: rowNo,
        message: 'Tanggal, deskripsi, atau nominal pengeluaran tidak valid'
      })
      continue
    }
    const rawCat = cell(r, cols, 'kategori', 'category').toLowerCase()
    const category: CashflowCategory = CASHFLOW_CATEGORIES.includes(rawCat as CashflowCategory)
      ? (rawCat as CashflowCategory)
      : 'uncategorized'
    validRows.push({ category, description, amountIdr, occurredAt })
  }
  return { totalRows: matrix.length - 1, validRows, errors }
}

export function validateTransactionMatrix(
  matrix: string[][],
  timezone = 'Asia/Jakarta'
): ValidationResult<ParsedTransactionRow> {
  if (matrix.length < 2) {
    return {
      totalRows: 0,
      validRows: [],
      errors: [{ row: 1, message: 'Berkas tidak memiliki baris data' }]
    }
  }
  const cols = buildColIndex(matrix[0])
  const validRows: ParsedTransactionRow[] = []
  const errors: ImportRowError[] = []

  for (let i = 1; i < matrix.length; i += 1) {
    const r = matrix[i]
    const rowNo = i + 1
    const transactedAt = parseDateIsoJakarta(cell(r, cols, 'tanggal', 'transacted_at', 'date'))
    const productNameOrSku = cell(r, cols, 'produk', 'product', 'sku')
    const qty = parseIntNonNeg(cell(r, cols, 'qty', 'jumlah'), -1)
    const unitPriceIdr = parseIntNonNeg(cell(r, cols, 'harga_satuan', 'unit_price', 'harga'), -1)
    if (
      !transactedAt ||
      !productNameOrSku ||
      qty === null ||
      qty <= 0 ||
      unitPriceIdr === null ||
      unitPriceIdr < 0
    ) {
      errors.push({ row: rowNo, message: 'Tanggal, produk, qty, atau harga satuan tidak valid' })
      continue
    }
    const rawMethod = cell(r, cols, 'metode_bayar', 'payment_method').toLowerCase()
    const paymentMethod: PosPaymentMethod = POS_PAYMENT_METHODS.includes(
      rawMethod as PosPaymentMethod
    )
      ? (rawMethod as PosPaymentMethod)
      : 'cash'
    validRows.push({
      receiptNo: cell(r, cols, 'no_struk', 'receipt_no') || null,
      productNameOrSku,
      qty,
      unitPriceIdr,
      paymentMethod,
      transactedAt,
      businessDate: formatBusinessDate(transactedAt, timezone)
    })
  }
  return { totalRows: matrix.length - 1, validRows, errors }
}

export function validateMatrixByType(
  importType: ImportType,
  matrix: string[][],
  timezone = 'Asia/Jakarta'
): ValidationResult<unknown> {
  if (importType === 'products') {
    return validateProductMatrix(matrix)
  }
  if (importType === 'customers') {
    return validateCustomerMatrix(matrix)
  }
  if (importType === 'expenses') {
    return validateExpenseMatrix(matrix)
  }
  return validateTransactionMatrix(matrix, timezone)
}
