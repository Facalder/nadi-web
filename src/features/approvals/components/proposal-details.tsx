import { CASHFLOW_CATEGORY_LABELS, formatIdr, formatNumberId } from '@/shared/format'
import type { ProposalItem } from '../types'
import {
  previewMessage,
  readNumber,
  readOrderLines,
  readStarterSeedPayload,
  readText,
  unitLabel
} from './proposal-payload'

type Row = { label: string; value: string }

function describePromo(payload: Record<string, unknown>): Row[] {
  const discount = readNumber(payload.discountValue)
  const days = readNumber(payload.durationDays)
  return [
    { label: 'Nama promo', value: readText(payload.name) },
    {
      label: 'Potongan',
      value: !discount
        ? ''
        : payload.promoType === 'fixed_amount'
          ? formatIdr(discount)
          : `${discount}%`
    },
    { label: 'Berlaku', value: days ? `${days} hari` : '' }
  ]
}

function describeStarterSeed(payload: ProposalItem['proposedPayload']): Row[] {
  const data = readStarterSeedPayload(payload)
  if (!data) return []
  const menus = data.products.filter((item) => item.itemType === 'finished_good')
  const materials = data.products.filter((item) => item.itemType === 'raw_material')
  const recipeMenus = new Set(data.recipes.map((recipe) => recipe.productSku)).size
  return [
    {
      label: `Menu jual (${menus.length})`,
      value: menus.map((item) => `${item.name} (${formatIdr(item.sellPriceIdr)})`).join(', ')
    },
    {
      label: `Bahan baku (${materials.length})`,
      value: materials
        .map((item) => `${item.name} ${formatNumberId(item.stockQty)} ${unitLabel(item.unit)}`)
        .join(', ')
    },
    {
      label: 'Resep dasar',
      value:
        recipeMenus > 0
          ? `${recipeMenus} menu langsung terhubung ke bahan baku (${data.recipes.length} takaran)`
          : ''
    },
    {
      label: `Pemasok (${data.suppliers.length})`,
      value: data.suppliers.map((sup) => sup.name).join(', ')
    }
  ]
}

type DetailSource = Pick<ProposalItem, 'actionType' | 'proposedPayload' | 'customerName'>

function describeProposal(item: DetailSource): Row[] {
  const payload = item.proposedPayload
  switch (item.actionType) {
    case 'po_issue':
    case 'po_draft':
      return [
        ...readOrderLines(payload).map((line) => ({
          label: line.productName,
          value: `${formatNumberId(line.qtyOrdered)} ${unitLabel(line.unit)} × ${formatIdr(line.unitCostIdr)}`
        })),
        { label: 'Pemasok', value: readText(payload.supplierName) }
      ]
    case 'price_change_apply':
      return [
        { label: 'Menu', value: readText(payload.productName) },
        {
          label: 'Harga sekarang',
          value: readNumber(payload.currentSellPriceIdr)
            ? formatIdr(readNumber(payload.currentSellPriceIdr))
            : ''
        },
        { label: 'Harga baru', value: formatIdr(readNumber(payload.newSellPriceIdr)) }
      ]
    case 'promo_draft':
    case 'promo_activate':
    case 'bundle_draft':
      return describePromo(payload)
    case 'customer_followup_draft':
    case 'customer_blast_simulate':
      return [
        { label: 'Pelanggan', value: item.customerName ?? '' },
        { label: 'Pesan', value: previewMessage(item) }
      ]
    case 'stock_adjustment_apply':
      return [
        { label: 'Menu', value: readText(payload.productName) },
        { label: 'Perubahan stok', value: formatNumberId(readNumber(payload.qtyDelta)) }
      ]
    case 'expense_categorization':
      return [
        {
          label: 'Kategori baru',
          value:
            (CASHFLOW_CATEGORY_LABELS as Record<string, string>)[readText(payload.category)] ?? ''
        }
      ]
    case 'starter_data_seed':
      return describeStarterSeed(payload)
    case 'catalog_batch_apply':
      return [{ label: 'Ringkasan', value: readText(payload.title) || 'Perubahan katalog massal' }]
    case 'role_create': {
      const perms = Array.isArray(payload.permissions) ? payload.permissions : []
      return [
        { label: 'Nama jabatan', value: readText(payload.name) },
        { label: 'Keterangan', value: readText(payload.description) },
        { label: 'Jumlah hak akses', value: perms.length > 0 ? `${perms.length} izin` : '' }
      ]
    }
    case 'customer_create': {
      const list = Array.isArray(payload.customers) ? payload.customers : []
      const names = list
        .map((c) => readText((c as Record<string, unknown>)?.fullName))
        .filter(Boolean)
      return [{ label: `Pelanggan (${names.length})`, value: names.slice(0, 8).join(', ') }]
    }
    case 'cashflow_create': {
      const entries = Array.isArray(payload.entries) ? payload.entries : []
      return entries.slice(0, 6).map((entry) => {
        const row = (entry ?? {}) as Record<string, unknown>
        return {
          label: readText(row.description) || 'Catatan kas',
          value: formatIdr(readNumber(row.amountIdr))
        }
      })
    }
    case 'access_operation_apply':
    case 'sales_order_apply':
    case 'store_operation_apply':
    case 'record_change_apply': {
      const rows = Array.isArray(payload.rows) ? payload.rows : []
      return rows.map((row) => {
        const change = (row ?? {}) as Record<string, unknown>
        return { label: readText(change.label), value: readText(change.value) }
      })
    }
    case 'calendar_event_create':
      return [
        { label: 'Tanggal', value: readText(payload.eventDate) },
        { label: 'Agenda', value: readText(payload.title) },
        { label: 'Catatan', value: readText(payload.notes) }
      ]
  }
}

export function ProposalDetails({ item }: { item: DetailSource }) {
  const rows = describeProposal(item).filter((row) => row.value !== '')
  if (rows.length === 0) return null
  return (
    <dl className="grid grid-cols-1 gap-2">
      {rows.map((row) => (
        <div key={`${row.label}-${row.value}`} className="flex min-w-0 flex-col gap-0.5">
          <dt className="text-xs text-muted-foreground">{row.label}</dt>
          <dd className="type-numeric text-sm font-medium break-words text-foreground">
            {row.value}
          </dd>
        </div>
      ))}
    </dl>
  )
}
