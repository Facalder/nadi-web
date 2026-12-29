import { describe, expect, it } from 'vitest'
import { formatAuditAction } from '@/shared/audit-labels'

describe('label catatan aktivitas', () => {
  it('memakai kalimat khusus bila tersedia', () => {
    expect(formatAuditAction('workspace_created')).toBe('Buat toko baru')
    expect(formatAuditAction('platform.controls_updated')).toBe('Ubah kontrol platform')
  })

  it('menyusun kalimat dari jenis data dan tindakannya', () => {
    expect(formatAuditAction('supplier_created')).toBe('Tambah pemasok')
    expect(formatAuditAction('product_category_restored')).toBe('Pulihkan kategori')
    expect(formatAuditAction('cashflow_entry_expired_purged')).toBe(
      'Hapus catatan uang kedaluwarsa otomatis'
    )
    expect(formatAuditAction('ai_record.customer_delete')).toBe('Hapus pelanggan ke tempat sampah')
    expect(formatAuditAction('promo.batch_update')).toBe('Ubah beberapa promo')
  })

  it('tetap terbaca untuk tindakan yang belum dikenal', () => {
    expect(formatAuditAction('sesuatu.yang_baru')).toBe('sesuatu yang baru')
  })
})
