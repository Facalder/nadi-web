import { PRODUCTS_CSV_TEMPLATE } from '@/features/onboarding/components/onboarding-preview'
import type { ImportFilePreview, ImportPreviewRow } from '@/features/onboarding/types'
import { getPublicEnv, mbToBytes } from '@/shared/env'
import { formatIdr } from '@/shared/format'

function parseCsvLine(line: string): string[] {
  const cells: string[] = []
  let current = ''
  let inQuotes = false
  for (const ch of line) {
    if (ch === '"') {
      inQuotes = !inQuotes
    } else if (ch === ',' && !inQuotes) {
      cells.push(current.trim())
      current = ''
    } else {
      current += ch
    }
  }
  cells.push(current.trim())
  return cells
}

function parseCsvPreview(text: string): { rowCount: number; sampleRows: ImportPreviewRow[] } {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
  if (lines.length <= 1) {
    return { rowCount: 0, sampleRows: [] }
  }
  const headers = parseCsvLine(lines[0]).map((header) => header.toLowerCase())
  const nameIdx = headers.indexOf('nama')
  const priceIdx = headers.indexOf('harga_jual')
  const stockIdx = headers.indexOf('stok')
  const dataLines = lines.slice(1)
  const sampleRows = dataLines.slice(0, 3).map((line) => {
    const cols = parseCsvLine(line)
    const rawPrice = priceIdx >= 0 ? Number(cols[priceIdx]) : Number.NaN
    return {
      name: (nameIdx >= 0 ? cols[nameIdx] : (cols[1] ?? cols[0])) || 'Tanpa nama',
      price: Number.isFinite(rawPrice) ? formatIdr(rawPrice) : '-',
      stock: stockIdx >= 0 ? cols[stockIdx] || '0' : '-'
    }
  })
  return { rowCount: dataLines.length, sampleRows }
}

export async function readImportFile(
  file: File
): Promise<{ error?: string; preview?: ImportFilePreview }> {
  const lower = file.name.toLowerCase()
  const isCsv = lower.endsWith('.csv')
  const isXlsx = lower.endsWith('.xlsx')
  if (!isCsv && !isXlsx) {
    return { error: 'Pilih berkas berformat .csv atau .xlsx.' }
  }
  if (file.size === 0) {
    return { error: 'Berkas yang dipilih kosong.' }
  }
  const maxImportMb = getPublicEnv().NEXT_PUBLIC_MAX_IMPORT_FILE_MB
  if (file.size > mbToBytes(maxImportMb)) {
    return { error: `Ukuran berkas maksimal ${maxImportMb} MB.` }
  }
  if (isXlsx) {
    return {
      preview: {
        fileName: file.name,
        sizeBytes: file.size,
        kind: 'xlsx',
        rowCount: null,
        sampleRows: []
      }
    }
  }
  const parsed = parseCsvPreview(await file.text())
  if (parsed.rowCount === 0) {
    return { error: 'Tidak ditemukan baris menu. Pastikan isi berada di bawah baris judul.' }
  }
  return {
    preview: { fileName: file.name, sizeBytes: file.size, kind: 'csv', ...parsed }
  }
}

export function downloadImportTemplate() {
  const blob = new Blob([PRODUCTS_CSV_TEMPLATE], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = 'contoh-daftar-menu-nadi.csv'
  anchor.click()
  URL.revokeObjectURL(url)
}
