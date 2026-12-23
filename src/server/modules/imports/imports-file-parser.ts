import 'server-only'
import { BadRequestError } from '@/server/api/errors'
import type { ImportType } from '@/shared/enums'

export type DetectedImportFormat = {
  ext: 'csv' | 'xlsx'
  mimeType: string
  entrySource: 'csv_import' | 'excel_import'
}

const CSV_MIME_SET = new Set([
  'text/csv',
  'application/csv',
  'text/plain',
  'application/vnd.ms-excel'
])
const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

export const IMPORT_SAMPLE_TEMPLATES: Record<ImportType, string> = {
  products:
    'sku,nama,kategori,harga_jual,hpp,stok,min_stok,satuan\nKOPI-01,Es Kopi Susu,Minuman,22000,9000,50,10,pcs\n',
  customers:
    'nama,telepon,email,alamat\nBudi Santoso,081234567890,budi@contoh.id,Jl. Sudirman No 5\n',
  expenses:
    'tanggal,kategori,deskripsi,nominal\n2026-12-22,bahan_baku,Beli susu UHT 12 karton,240000\n',
  transactions:
    'tanggal,no_struk,produk,qty,harga_satuan,metode_bayar\n2026-12-22,IMP-001,Es Kopi Susu,2,22000,qris\n'
}

export function detectAndValidateFileMagic(
  filename: string,
  claimedMime: string,
  bytes: Uint8Array
): DetectedImportFormat {
  if (bytes.length === 0) {
    throw new BadRequestError('Berkas impor tidak boleh kosong', 'EMPTY_IMPORT_FILE')
  }
  const lowerName = filename.trim().toLowerCase()
  const isZipMagic =
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    bytes[2] === 0x03 &&
    bytes[3] === 0x04

  if (lowerName.endsWith('.xlsx')) {
    if (!isZipMagic) {
      throw new BadRequestError('Isi berkas .xlsx tidak valid atau rusak', 'INVALID_FILE_MAGIC')
    }
    return { ext: 'xlsx', mimeType: XLSX_MIME, entrySource: 'excel_import' }
  }

  if (lowerName.endsWith('.csv') || lowerName.endsWith('.tsv')) {
    if (isZipMagic || (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44)) {
      throw new BadRequestError(
        'Format isi berkas biner tidak cocok dengan ekstensi CSV',
        'INVALID_FILE_MAGIC'
      )
    }
    const sample = bytes.subarray(0, Math.min(bytes.length, 4096))
    for (const byte of sample) {
      if (byte === 0) {
        throw new BadRequestError(
          'Berkas CSV mengandung karakter biner tidak valid',
          'INVALID_FILE_MAGIC'
        )
      }
    }
    const normalizedMime = CSV_MIME_SET.has(claimedMime) ? claimedMime : 'text/csv'
    return { ext: 'csv', mimeType: normalizedMime, entrySource: 'csv_import' }
  }

  throw new BadRequestError('Ekstensi berkas wajib .csv, .tsv, atau .xlsx', 'UNSUPPORTED_FILE_TYPE')
}

export async function computeSha256Hex(bytes: Uint8Array): Promise<string> {
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  const digest = await crypto.subtle.digest('SHA-256', copy.buffer)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const out: string[] = []
  let cur = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"'
        i += 1
      } else {
        inQuotes = !inQuotes
      }
    } else if (ch === delimiter && !inQuotes) {
      out.push(cur.trim())
      cur = ''
    } else {
      cur += ch
    }
  }
  out.push(cur.trim())
  return out
}

export function parseCsvMatrix(rawText: string): string[][] {
  const text = rawText
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
  const lines = text.split('\n').filter((line) => line.trim().length > 0)
  if (lines.length === 0) {
    return []
  }
  const header = lines[0]
  const delimiter =
    header.includes(';') && !header.includes(',') ? ';' : header.includes('\t') ? '\t' : ','
  return lines.map((line) => splitCsvLine(line, delimiter))
}

const MAX_XLSX_ENTRY_BYTES = 16 * 1024 * 1024

async function readStreamWithLimit(
  stream: ReadableStream<Uint8Array>,
  maxBytes: number
): Promise<Uint8Array> {
  const reader = stream.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) {
      break
    }
    total += value.byteLength
    if (total > maxBytes) {
      await reader.cancel()
      throw new BadRequestError('Isi berkas .xlsx melebihi batas ukuran aman', 'XLSX_TOO_LARGE')
    }
    chunks.push(value)
  }
  const merged = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    merged.set(chunk, offset)
    offset += chunk.byteLength
  }
  return merged
}

async function readZipEntryText(bytes: Uint8Array, targetPath: string): Promise<string | null> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const decoder = new TextDecoder()
  let offset = 0
  while (offset + 30 <= bytes.length) {
    if (view.getUint32(offset, true) !== 0x04034b50) {
      break
    }
    const method = view.getUint16(offset + 8, true)
    const compSize = view.getUint32(offset + 18, true)
    const nameLen = view.getUint16(offset + 26, true)
    const extraLen = view.getUint16(offset + 28, true)
    const nameStart = offset + 30
    const dataStart = nameStart + nameLen + extraLen
    const name = decoder.decode(bytes.subarray(nameStart, nameStart + nameLen))
    const slice = bytes.subarray(dataStart, dataStart + compSize)
    offset = dataStart + compSize
    if (name !== targetPath) {
      continue
    }
    if (method === 0) {
      if (slice.byteLength > MAX_XLSX_ENTRY_BYTES) {
        throw new BadRequestError('Isi berkas .xlsx melebihi batas ukuran aman', 'XLSX_TOO_LARGE')
      }
      return decoder.decode(slice)
    }
    if (method === 8) {
      const ds = new DecompressionStream('deflate-raw')
      const copy = new Uint8Array(slice.byteLength)
      copy.set(slice)
      const stream = new Blob([copy.buffer]).stream().pipeThrough(ds)
      const inflated = await readStreamWithLimit(stream, MAX_XLSX_ENTRY_BYTES)
      return decoder.decode(inflated)
    }
    throw new BadRequestError('Metode kompresi .xlsx tidak didukung', 'INVALID_XLSX')
  }
  return null
}

function decodeXmlEntities(raw: string): string {
  return raw
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'")
}

export async function parseXlsxMatrix(bytes: Uint8Array): Promise<string[][]> {
  const [sharedXml, sheetXml] = await Promise.all([
    readZipEntryText(bytes, 'xl/sharedStrings.xml'),
    readZipEntryText(bytes, 'xl/worksheets/sheet1.xml')
  ])
  if (!sheetXml) {
    throw new BadRequestError('Worksheet pertama pada berkas .xlsx tidak ditemukan', 'INVALID_XLSX')
  }
  const shared: string[] = []
  if (sharedXml) {
    for (const match of sharedXml.matchAll(/<si>[\s\S]*?<\/si>/g)) {
      const textParts = Array.from(match[0].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)).map((m) =>
        decodeXmlEntities(m[1])
      )
      shared.push(textParts.join(''))
    }
  }
  const rows: string[][] = []
  for (const rowMatch of sheetXml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
    const rowCells: string[] = []
    for (const cellMatch of rowMatch[1].matchAll(/<c([^>]*)>([\s\S]*?)<\/c>/g)) {
      const attrs = cellMatch[1]
      const body = cellMatch[2]
      const isShared = /\bt="s"/.test(attrs)
      const valMatch = /<v>([\s\S]*?)<\/v>/.exec(body) ?? /<t[^>]*>([\s\S]*?)<\/t>/.exec(body)
      const rawVal = valMatch ? decodeXmlEntities(valMatch[1]) : ''
      rowCells.push(isShared ? (shared[Number(rawVal)] ?? '') : rawVal.trim())
    }
    if (rowCells.some((cell) => cell.length > 0)) {
      rows.push(rowCells)
    }
  }
  return rows
}

export async function parseSpreadsheetMatrix(
  ext: 'csv' | 'xlsx',
  bytes: Uint8Array
): Promise<string[][]> {
  if (ext === 'xlsx') {
    return parseXlsxMatrix(bytes)
  }
  return parseCsvMatrix(new TextDecoder().decode(bytes))
}
