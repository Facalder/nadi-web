import { describe, expect, it } from 'vitest'
import {
  detectAndValidateFileMagic,
  parseCsvMatrix
} from '@/server/modules/imports/imports-file-parser'
import {
  validateExpenseMatrix,
  validateProductMatrix
} from '@/server/modules/imports/imports-row-validator'

describe('Imports magic-bytes & CSV parser', () => {
  it('menolak file palsu biner yang menyamar sebagai .csv', () => {
    const zipBytes = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00])
    expect(() => detectAndValidateFileMagic('palsu.csv', 'text/csv', zipBytes)).toThrowError()

    const csvBytes = new TextEncoder().encode('nama,harga_jual\nKopi Susu,22000\n')
    expect(() =>
      detectAndValidateFileMagic('palsu.xlsx', 'application/zip', csvBytes)
    ).toThrowError()

    const validCsv = detectAndValidateFileMagic('produk.csv', 'text/csv', csvBytes)
    expect(validCsv.ext).toBe('csv')
  })

  it('mem-parsing CSV bertanda titik-koma dan memvalidasi baris produk & pengeluaran', () => {
    const matrix = parseCsvMatrix('sku;nama;harga_jual;stok\nKOPI-1;Kopi Hitam;15000;10\n;;;\n')
    const res = validateProductMatrix(matrix)
    expect(res.totalRows).toBe(2)
    expect(res.validRows).toHaveLength(1)
    expect(res.errors).toEqual([
      { row: 3, message: 'Nama produk atau angka harga/stok tidak valid' }
    ])

    const exp = validateExpenseMatrix(
      parseCsvMatrix('tanggal,kategori,deskripsi,nominal\n2026-12-22,bahan_baku,Beli Gula,50000\n')
    )
    expect(exp.validRows).toHaveLength(1)
    expect(exp.validRows[0]?.amountIdr).toBe(50000)
  })
})
