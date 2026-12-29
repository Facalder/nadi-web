import { describe, expect, it } from 'vitest'
import { extractErrorDigest, isChunkLoadFailure } from '@/lib/platform-status'
import { normalizeRoutePattern } from '@/server/modules/platform/platform-telemetry.service'
import {
  normalizeWhatsappHref,
  requiresControlReauth,
  resolveEffectiveMaintenanceMode
} from '@/shared/platform-schemas'
import { buildAdminPath, parseDashboardPath } from '@/shared/routes'
import { sanitizeAdminSubpathQuery, sanitizeAuthPageQuery } from '@/shared/url-hygiene'
import { buildWorkerFallbackResponse } from '@/worker/fallback-response'

describe('platform maintenance and reauth helpers', () => {
  it('resolves effective maintenance mode including scheduled start', () => {
    const now = new Date('2026-12-28T12:00:00.000Z')
    expect(
      resolveEffectiveMaintenanceMode(
        {
          maintenanceMode: 'normal',
          maintenanceScheduledStartAt: new Date('2026-12-28T13:00:00.000Z'),
          maintenanceScheduledMode: 'full'
        },
        now
      )
    ).toBe('normal')

    expect(
      resolveEffectiveMaintenanceMode(
        {
          maintenanceMode: 'normal',
          maintenanceScheduledStartAt: new Date('2026-12-28T11:55:00.000Z'),
          maintenanceScheduledMode: 'read_only'
        },
        now
      )
    ).toBe('read_only')

    expect(
      resolveEffectiveMaintenanceMode(
        {
          maintenanceMode: 'full',
          maintenanceScheduledStartAt: null,
          maintenanceScheduledMode: null
        },
        now
      )
    ).toBe('full')
  })

  it('requires reauth only for sensitive platform control changes', () => {
    const base = {
      maintenanceMode: 'normal' as const,
      maintenanceScheduledStartAt: null,
      maintenanceScheduledMode: null,
      registrationEnabled: true,
      aiGlobalPaused: false
    }
    expect(requiresControlReauth(base, base)).toBe(false)
    expect(requiresControlReauth(base, { ...base, maintenanceMode: 'read_only' })).toBe(true)
    expect(requiresControlReauth(base, { ...base, registrationEnabled: false })).toBe(true)
    expect(requiresControlReauth(base, { ...base, aiGlobalPaused: true })).toBe(true)
    expect(
      requiresControlReauth(
        { ...base, maintenanceMode: 'full' },
        { ...base, maintenanceMode: 'normal' }
      )
    ).toBe(false)
  })

  it('normalizes WhatsApp numbers into wa.me links', () => {
    expect(normalizeWhatsappHref('0812-3456-7890')).toBe('https://wa.me/6281234567890')
    expect(normalizeWhatsappHref('+62 812 3456 7890')).toBe('https://wa.me/6281234567890')
    expect(normalizeWhatsappHref('')).toBeNull()
  })
})

describe('admin route hygiene, telemetry normalization, and worker fallback', () => {
  it('preserves admin subpaths and sanitizes admin and login session query params', () => {
    expect(parseDashboardPath('/dasbor/admin/kontrol')).toEqual({
      isAdmin: true,
      roleSlug: null,
      subpath: '/kontrol'
    })
    expect(parseDashboardPath('/dashboard/admin/toko')).toEqual({
      isAdmin: true,
      roleSlug: null,
      subpath: '/toko'
    })
    expect(buildAdminPath('/toko')).toBe('/dasbor/admin/toko')

    const cleanAdmin = sanitizeAdminSubpathQuery(
      '/toko',
      new URLSearchParams('q=kopi&status=suspended&jenis=coffee_shop&masalah=any&evil=1')
    )
    expect(cleanAdmin.toString()).toBe('q=kopi&status=suspended&jenis=coffee_shop&masalah=any')

    const cleanAdminPage = (subpath: string, query: string) =>
      sanitizeAdminSubpathQuery(subpath, new URLSearchParams(query)).toString()
    const incidentId = '123e4567-e89b-12d3-a456-426614174000'
    expect(
      cleanAdminPage(
        '/pemantauan',
        `tampilan=resolved&sumber=store&tingkat=critical&masalah=${incidentId}&evil=1`
      )
    ).toBe(`tampilan=resolved&sumber=store&tingkat=critical&masalah=${incidentId}`)
    expect(cleanAdminPage('/pemantauan', 'tampilan=semua&masalah=../toko')).toBe('')
    expect(cleanAdminPage('/pengguna', 'q=budi&status=blocked')).toBe('q=budi&status=blocked')
    expect(cleanAdminPage('/aktivitas', 'kategori=apa-saja')).toBe('')
    expect(cleanAdminPage('', 'q=kopi')).toBe('')

    const cleanLogin = sanitizeAuthPageQuery(
      '/masuk',
      new URLSearchParams('sesi=berakhir&tujuan=/dasbor/pemilik&other=1'),
      (v) => v
    )
    expect(cleanLogin.toString()).toBe('sesi=berakhir&tujuan=%2Fdasbor%2Fpemilik')
  })

  it('normalizes route patterns without leaking UUIDs or query strings', () => {
    expect(
      normalizeRoutePattern(
        '/api/v1/admin/workspaces/123e4567-e89b-12d3-a456-426614174000/status?secret=1'
      )
    ).toBe('/api/v1/admin/workspaces/:id/status')
    expect(normalizeRoutePattern('/dasbor/pemilik/produk/99214')).toBe('/dasbor/pemilik/produk/:id')
  })

  it('detects chunk errors and digests safely', () => {
    expect(isChunkLoadFailure(new Error('Loading chunk 42 failed'))).toBe(true)
    expect(isChunkLoadFailure(new Error('Failed to fetch dynamically imported module'))).toBe(true)
    expect(isChunkLoadFailure(new Error('Regular error'))).toBe(false)
    expect(extractErrorDigest({ digest: 'abc123' })).toBe('abc123')
    expect(extractErrorDigest('plain')).toBeNull()
  })

  it('returns HTML 503 fallback for pages and JSON 503 for API routes', async () => {
    const htmlRes = buildWorkerFallbackResponse(
      new Request('https://nadi.example/dasbor/pemilik'),
      'ray-<test>'
    )
    expect(htmlRes.status).toBe(503)
    expect(htmlRes.headers.get('content-type')).toContain('text/html')
    const htmlBody = await htmlRes.text()
    expect(htmlBody).toContain('Layanan sedang mengalami gangguan sementara')
    expect(htmlBody).toContain('ray-&lt;test&gt;')

    const apiRes = buildWorkerFallbackResponse(
      new Request('https://nadi.example/api/v1/catalog/products'),
      'ray-api-1'
    )
    expect(apiRes.status).toBe(503)
    const apiBody = (await apiRes.json()) as { success: boolean; error: { code: string } }
    expect(apiBody.success).toBe(false)
    expect(apiBody.error.code).toBe('SERVICE_UNAVAILABLE')
  })
})
