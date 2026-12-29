import { createRandomUuid } from '@/shared/random-id'
import type { ChatAttachmentDraft } from '../types'

const MAX_CSV_BYTES = 500_000
const MAX_CSV_CHARS = 40_000
const MAX_IMAGE_RAW_BYTES = 8 * 1024 * 1024
const MAX_IMAGE_DATA_URL_CHARS = 370_000
const IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])

function compressImageToDataUrl(file: File): Promise<{ dataUrl: string; mimeType: 'image/jpeg' }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file)
    const img = new window.Image()
    img.onload = () => {
      try {
        const maxSide = 1024
        const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1))
        const width = Math.max(1, Math.round(img.width * scale))
        const height = Math.max(1, Math.round(img.height * scale))
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          reject(new Error('Browser tidak mendukung pemrosesan gambar.'))
          return
        }
        ctx.drawImage(img, 0, 0, width, height)
        let dataUrl = canvas.toDataURL('image/jpeg', 0.8)
        if (dataUrl.length > MAX_IMAGE_DATA_URL_CHARS) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.55)
        }
        if (dataUrl.length > MAX_IMAGE_DATA_URL_CHARS) {
          reject(new Error('Ukuran gambar terlalu besar. Coba pilih gambar yang lebih kecil.'))
          return
        }
        resolve({ dataUrl, mimeType: 'image/jpeg' })
      } finally {
        URL.revokeObjectURL(objectUrl)
      }
    }
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error('Gambar tidak dapat dibaca.'))
    }
    img.src = objectUrl
  })
}

export async function readChatAttachmentFile(file: File): Promise<ChatAttachmentDraft> {
  const name = file.name.trim().slice(0, 120) || 'lampiran'
  const lower = name.toLowerCase()

  if (IMAGE_MIME_TYPES.has(file.type)) {
    if (file.size > MAX_IMAGE_RAW_BYTES) {
      throw new Error(`Gambar "${name}" melebihi batas 8 MB.`)
    }
    const { dataUrl, mimeType } = await compressImageToDataUrl(file)
    return {
      id: createRandomUuid(),
      kind: 'image',
      name,
      mimeType,
      dataUrl,
      summary: 'Gambar siap dianalisis'
    }
  }

  if (lower.endsWith('.csv') || lower.endsWith('.tsv') || file.type === 'text/csv') {
    if (file.size === 0) {
      throw new Error(`Berkas "${name}" kosong.`)
    }
    if (file.size > MAX_CSV_BYTES) {
      throw new Error(`Berkas CSV "${name}" melebihi batas 500 KB.`)
    }
    const rawText = await file.text()
    const content = rawText.slice(0, MAX_CSV_CHARS).trim()
    if (!content) {
      throw new Error(`Isi berkas "${name}" kosong.`)
    }
    const rowCount = Math.max(0, content.split(/\r?\n/).filter((line) => line.trim()).length - 1)
    return {
      id: createRandomUuid(),
      kind: 'csv',
      name,
      mimeType: 'text/csv',
      content,
      summary: `${rowCount} baris data CSV`
    }
  }

  throw new Error(`Format "${name}" belum didukung. Pilih gambar (JPG/PNG/WebP) atau berkas CSV.`)
}
