import { describe, expect, it } from 'vitest'
import { roleFormSchema } from '@/shared/ops-schemas'
import {
  buildDashboardEntryHref,
  buildDashboardPath,
  buildDashboardRoutes,
  isLegacyDashboardPath,
  isReservedRoleSlug,
  parseDashboardPath,
  resolveDashboardSubpath,
  resolveWorkspaceRoleSlug
} from '@/shared/routes'
import {
  sanitizeAuthPageQuery,
  sanitizeDashboardSubpathQuery,
  sanitizeEmailParam,
  sanitizeTokenParam
} from '@/shared/url-hygiene'

describe('unified dashboard routes', () => {
  it('builds and parses admin, owner, custom-role, and legacy subpaths', () => {
    expect(buildDashboardPath('pemilik')).toBe('/dasbor/pemilik')
    expect(buildDashboardPath('kepala-dapur', '/produk/kategori')).toBe(
      '/dasbor/kepala-dapur/produk/kategori'
    )
    expect(buildDashboardEntryHref('/kasir')).toBe('/dasbor?tujuan=%2Fkasir')
    expect(parseDashboardPath('/dasbor/admin')).toEqual({
      isAdmin: true,
      roleSlug: null,
      subpath: ''
    })
    expect(parseDashboardPath('/dashboard/admin')).toEqual({
      isAdmin: true,
      roleSlug: null,
      subpath: ''
    })
    expect(parseDashboardPath('/dasbor/pemilik/produk')).toEqual({
      isAdmin: false,
      roleSlug: 'pemilik',
      subpath: '/produk'
    })
    expect(parseDashboardPath('/dasbor/kepala-dapur/kitchen')).toEqual({
      isAdmin: false,
      roleSlug: 'kepala-dapur',
      subpath: '/dapur'
    })
    expect(parseDashboardPath('/dasbor/kasir')).toEqual({
      isAdmin: false,
      roleSlug: 'kasir',
      subpath: ''
    })
    expect(parseDashboardPath('/dasbor/produk/kategori')).toEqual({
      isAdmin: false,
      roleSlug: null,
      subpath: '/produk/kategori'
    })
    expect(buildDashboardRoutes('kasir').POS).toBe('/dasbor/kasir/kasir')
    expect(buildDashboardRoutes('kasir').SETTINGS_ACCOUNT).toBe(
      '/dasbor/kasir/pengaturan?konteks=akun&bagian=profil'
    )
    expect(resolveWorkspaceRoleSlug({ systemKey: 'owner', roleSlug: 'custom-owner' })).toBe(
      'pemilik'
    )
    expect(resolveWorkspaceRoleSlug({ systemKey: 'cashier', roleSlug: 'cashier' })).toBe('kasir')
    expect(resolveWorkspaceRoleSlug({ systemKey: null, roleSlug: 'barista' })).toBe('barista')
    expect(resolveWorkspaceRoleSlug(null)).toBeNull()
  })

  it('validates allowed subpaths, strips dirty filter params, and detects legacy paths', () => {
    expect(resolveDashboardSubpath('/pos')).toBe('/kasir')
    expect(resolveDashboardSubpath('/kitchen')).toBe('/dapur')
    expect(resolveDashboardSubpath('/pengaturan?context=workspace&section=roles')).toBe(
      '/pengaturan?konteks=toko&bagian=jabatan'
    )
    expect(resolveDashboardSubpath("/produk?id=1' OR 1=1--&q=<script>alert(1)</script>")).toBe(
      '/produk'
    )
    expect(resolveDashboardSubpath('/produk?tipe=bahan&evil=1')).toBe('/produk?tipe=bahan')
    expect(
      resolveDashboardSubpath("/produk/pesanan?barang=prod_1&jumlah=5&evil=1' OR '1'='1")
    ).toBe('/produk/pesanan?barang=prod_1&jumlah=5')
    expect(resolveDashboardSubpath('/unknown-route')).toBe('')
    expect(resolveDashboardSubpath('//evil.example')).toBe('')
    expect(isLegacyDashboardPath('/pos')).toBe(true)
    expect(isLegacyDashboardPath('/produk/kategori')).toBe(true)
    expect(isLegacyDashboardPath('/admin')).toBe(true)
    expect(isLegacyDashboardPath('/dasbor/pemilik/kasir')).toBe(false)
    expect(isLegacyDashboardPath('/masuk')).toBe(false)
  })

  it('sanitizes auth and dashboard query params against SQLi and malformed values', () => {
    const dirtyAuth = new URLSearchParams(
      "email=admin' OR 1=1--&verified=1&evil=<script>&next=/dasbor/pemilik"
    )
    const cleanAuth = sanitizeAuthPageQuery('/masuk', dirtyAuth, (v) => v)
    expect(cleanAuth.toString()).toBe('terverifikasi=1&tujuan=%2Fdasbor%2Fpemilik')

    const dirtySettings = new URLSearchParams("konteks=toko' OR 1=1&bagian=karyawan&drop=table")
    expect(sanitizeDashboardSubpathQuery('/pengaturan', dirtySettings).toString()).toBe(
      'bagian=karyawan'
    )

    expect(sanitizeEmailParam('owner@toko.id')).toBe('owner@toko.id')
    expect(sanitizeEmailParam("a@b.co' OR 1=1--")).toBeUndefined()
    expect(sanitizeTokenParam('abc_123.token-ok')).toBe('abc_123.token-ok')
    expect(sanitizeTokenParam("tok' UNION SELECT * FROM user--")).toBeUndefined()
  })

  it('blocks reserved role slugs in helper and form schema', () => {
    expect(isReservedRoleSlug('admin')).toBe(true)
    expect(isReservedRoleSlug('owner')).toBe(true)
    expect(isReservedRoleSlug('pemilik')).toBe(true)
    expect(isReservedRoleSlug('produk')).toBe(true)
    expect(isReservedRoleSlug('kepala-dapur')).toBe(false)
    const base = {
      name: 'Kepala Dapur',
      description: '',
      permissions: ['workspace:read'],
      maxPoAmountIdr: -1,
      maxDiscountPercent: -1
    }
    expect(roleFormSchema.safeParse({ ...base, slug: 'admin' }).success).toBe(false)
    expect(roleFormSchema.safeParse({ ...base, slug: 'Owner' }).success).toBe(false)
    expect(roleFormSchema.safeParse({ ...base, slug: 'pemilik' }).success).toBe(false)
    expect(roleFormSchema.safeParse({ ...base, slug: 'kepala-dapur' }).success).toBe(true)
    expect(roleFormSchema.safeParse({ ...base, slug: '' }).success).toBe(true)
  })
})

describe('dashboard chart filters in the URL', () => {
  it('keeps valid chart filters in order and drops the rest', () => {
    const clean = (subpath: string, query: string) =>
      sanitizeDashboardSubpathQuery(subpath, new URLSearchParams(query)).toString()

    const overview = 'menu=prod_1&rentang=90&kategori=Kopi+%26+Teh'
    expect(clean('', overview)).toBe(overview)
    expect(clean('', 'dari=2026-12-01&sampai=2026-12-07')).toBe('dari=2026-12-01&sampai=2026-12-07')
    expect(clean('', 'rentang=12&dari=kemarin&menu=a%27+OR+1%3D1&evil=1&periode=7d')).toBe('')

    const finance = 'periode=7d&bayar=qris'
    expect(clean('/keuangan', finance)).toBe(finance)
    expect(clean('/keuangan', 'kategori=gaji&periode=abad&bayar=emas&menu=prod_1')).toBe(
      'kategori=gaji'
    )
    expect(clean('/keuangan/shift', 'periode=7d')).toBe('')
  })
})
