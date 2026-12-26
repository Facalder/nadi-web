import { CASHFLOW_CATEGORY_LABELS, formatIdr, formatNumberId } from '@/shared/format'
import type { ProposalItem } from '../types'
import {
  readNumber,
  readOrderLines,
  readStarterSeedPayload,
  readText,
  unitLabel
} from './proposal-payload'

export type ProposalTableData = {
  title: string
  columns: readonly string[]
  rows: readonly (readonly string[])[]
  footer?: string
}

type Source = Pick<ProposalItem, 'actionType' | 'proposedPayload'>

const readList = (value: unknown): Record<string, unknown>[] =>
  Array.isArray(value) ? value.map((item) => (item ?? {}) as Record<string, unknown>) : []

const stockText = (qty: number, unit: string) => `${formatNumberId(qty)} ${unitLabel(unit)}`

function starterTables(payload: Source['proposedPayload']): ProposalTableData[] {
  const data = readStarterSeedPayload(payload)
  if (!data) return []
  const nameBySku = new Map(data.products.map((item) => [item.sku, item.name]))
  const unitBySku = new Map(data.products.map((item) => [item.sku, item.unit]))
  return [
    {
      title: 'Menu jual',
      columns: ['Menu', 'Harga jual', 'Modal'],
      rows: data.products
        .filter((item) => item.itemType === 'finished_good')
        .map((item) => [item.name, formatIdr(item.sellPriceIdr), formatIdr(item.costPriceIdr)])
    },
    {
      title: 'Bahan baku',
      columns: ['Bahan', 'Stok awal', 'Modal per satuan'],
      rows: data.products
        .filter((item) => item.itemType === 'raw_material')
        .map((item) => [
          item.name,
          stockText(item.stockQty, item.unit),
          formatIdr(item.costPriceIdr)
        ])
    },
    {
      title: 'Resep',
      columns: ['Menu', 'Bahan', 'Takaran'],
      rows: data.recipes.map((recipe) => [
        nameBySku.get(recipe.productSku) ?? recipe.productSku,
        nameBySku.get(recipe.ingredientSku) ?? recipe.ingredientSku,
        stockText(recipe.qtyRequired, unitBySku.get(recipe.ingredientSku) ?? 'pcs')
      ])
    },
    {
      title: 'Pemasok',
      columns: ['Nama', 'Kontak', 'Catatan'],
      rows: data.suppliers.map((item) => [
        item.name,
        item.phone || item.email || '-',
        item.notes || '-'
      ])
    }
  ]
}

function orderTables(payload: Source['proposedPayload']): ProposalTableData[] {
  const lines = readOrderLines(payload)
  const total = lines.reduce((sum, line) => sum + line.qtyOrdered * line.unitCostIdr, 0)
  const supplier = readText(payload.supplierName)
  return [
    {
      title: supplier ? `Pesanan ke ${supplier}` : 'Pesanan',
      columns: ['Barang', 'Jumlah', 'Harga satuan', 'Subtotal'],
      rows: lines.map((line) => [
        line.productName,
        stockText(line.qtyOrdered, line.unit),
        formatIdr(line.unitCostIdr),
        formatIdr(line.qtyOrdered * line.unitCostIdr)
      ]),
      footer: `Total ${formatIdr(total)}`
    }
  ]
}

function buildTables(item: Source): ProposalTableData[] {
  const payload = item.proposedPayload
  switch (item.actionType) {
    case 'starter_data_seed':
      return starterTables(payload)
    case 'po_issue':
    case 'po_draft':
      return orderTables(payload)
    case 'cashflow_create':
      return [
        {
          title: 'Catatan kas',
          columns: ['Keterangan', 'Kategori', 'Jumlah'],
          rows: readList(payload.entries).map((entry) => [
            readText(entry.description),
            (CASHFLOW_CATEGORY_LABELS as Record<string, string>)[readText(entry.category)] ?? '-',
            formatIdr(readNumber(entry.amountIdr))
          ])
        }
      ]
    case 'customer_create':
      return [
        {
          title: 'Pelanggan baru',
          columns: ['Nama', 'Telepon'],
          rows: readList(payload.customers).map((row) => [
            readText(row.fullName),
            readText(row.phone) || '-'
          ])
        }
      ]
    default:
      return []
  }
}

export function buildProposalTables(item: Source): ProposalTableData[] {
  return buildTables(item).filter((table) => table.rows.length > 0)
}
