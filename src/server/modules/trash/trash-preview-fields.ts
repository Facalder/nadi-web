import 'server-only'
import { CASHFLOW_ENTRY_TYPES, type CustomerSegment } from '@/shared/enums'
import { formatBytes } from '@/shared/file-size'
import {
  CUSTOMER_SEGMENT_LABELS,
  formatDateId,
  formatIdr,
  PERMISSION_LABELS
} from '@/shared/format'
import type { Permission } from '@/shared/permissions'
import type { TrashPreviewField } from './trash.types'

type FieldSpec = {
  key: string
  label: string
  format?: (value: unknown) => string | null
}

const rupiah = (value: unknown) => (typeof value === 'number' ? formatIdr(value) : null)

const FIELD_SPECS: readonly FieldSpec[] = [
  { key: 'name', label: 'Nama' },
  { key: 'title', label: 'Judul' },
  { key: 'sku', label: 'Kode' },
  { key: 'code', label: 'Kode' },
  { key: 'poNumber', label: 'Nomor pesanan' },
  { key: 'maskCode', label: 'Kode pelanggan' },
  {
    key: 'segmentTag',
    label: 'Kelompok',
    format: (value) => CUSTOMER_SEGMENT_LABELS[value as CustomerSegment] ?? null
  },
  {
    key: 'entryType',
    label: 'Jenis',
    format: (value) => (value === CASHFLOW_ENTRY_TYPES[0] ? 'Uang masuk' : 'Uang keluar')
  },
  { key: 'amountIdr', label: 'Nominal', format: rupiah },
  { key: 'sellPriceIdr', label: 'Harga jual', format: rupiah },
  { key: 'email', label: 'Email' },
  { key: 'employeeCode', label: 'Kode karyawan' },
  {
    key: 'eventDate',
    label: 'Tanggal',
    format: (value) => (typeof value === 'string' ? formatDateId(value) : null)
  },
  {
    key: 'permissions',
    label: 'Izin',
    format: (value) =>
      Array.isArray(value)
        ? value.map((item) => PERMISSION_LABELS[item as Permission] ?? item).join(', ')
        : null
  },
  {
    key: 'sizeBytes',
    label: 'Ukuran',
    format: (value) => (typeof value === 'number' ? formatBytes(value) : null)
  }
]

function parseSnapshot(snapshotJson: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(snapshotJson) as unknown
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

export function buildSnapshotFields(snapshotJson: string): TrashPreviewField[] {
  const snapshot = parseSnapshot(snapshotJson)
  return FIELD_SPECS.flatMap(({ key, label, format }) => {
    const raw = snapshot[key]
    if (raw === null || raw === undefined || raw === '') return []
    const value = format ? format(raw) : String(raw)
    return value ? [{ label, value }] : []
  })
}
