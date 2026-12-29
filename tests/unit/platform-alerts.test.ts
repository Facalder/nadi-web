import { describe, expect, it } from 'vitest'
import { buildPlatformAlertEmail } from '@/server/mail/ops-templates'
import { PlatformAlertEmail } from '@/server/mail/templates/platform-alert'
import { selectAlertsToEmail } from '@/server/modules/monitoring/monitoring-alerts.service'
import {
  buildAnalysisPrompt,
  parseAnalysisResponse
} from '@/server/modules/monitoring/monitoring-ai.service'
import { buildRuleSummary } from '@/server/modules/monitoring/monitoring-watch.service'
import { makeCandidate, makeIncident, minutesAgo, NOW } from '../support/watch-samples'

describe('pemilihan email admin', () => {
  it('menunggu masa tenggang sesuai tingkat', () => {
    const early = makeCandidate({ openedAt: minutesAgo(20) })
    expect(selectAlertsToEmail([early], null, NOW)).toEqual([])
    const critical = makeCandidate({ severity: 'critical', openedAt: minutesAgo(12) })
    expect(selectAlertsToEmail([critical], null, NOW)).toHaveLength(1)
    expect(selectAlertsToEmail([makeCandidate({ severity: 'info' })], null, NOW)).toEqual([])
  })

  it('tidak mengirim bila sudah dilihat, baru dikirim, atau sudah tiga kali', () => {
    const day = 24 * 60
    expect(selectAlertsToEmail([makeCandidate({ seenAt: minutesAgo(1) })], null, NOW)).toEqual([])
    const recent = makeCandidate({ emailedAt: minutesAgo(60), emailCount: 1 })
    expect(selectAlertsToEmail([recent], minutesAgo(60), NOW)).toEqual([])
    const due = makeCandidate({ emailedAt: minutesAgo(day + 1), emailCount: 1 })
    expect(selectAlertsToEmail([due], minutesAgo(day + 1), NOW)).toHaveLength(1)
    const exhausted = makeCandidate({ emailedAt: minutesAgo(day + 1), emailCount: 3 })
    expect(selectAlertsToEmail([exhausted], minutesAgo(day + 1), NOW)).toEqual([])
  })

  it('memberi jeda antar email, kecuali untuk masalah kritis', () => {
    const waiting = makeCandidate()
    expect(selectAlertsToEmail([waiting], minutesAgo(10), NOW)).toEqual([])
    const critical = makeCandidate({ incidentId: 'incident-2', severity: 'critical' })
    expect(selectAlertsToEmail([waiting, critical], minutesAgo(10), NOW)).toHaveLength(2)
  })
})

describe('analisis oleh AI', () => {
  it('menyamarkan nama toko dan kontak sebelum dikirim ke model', () => {
    const { prompt, refs } = buildAnalysisPrompt([
      makeIncident({ metricsJson: '{"kode":"hubungi budi@toko.test"}' })
    ])
    expect(prompt).not.toContain('Kopi Senja')
    expect(prompt).not.toContain('budi@toko.test')
    expect(prompt).toContain('Toko A')
    expect(refs.get('M1')).toBe('incident-1')
  })

  it('membuang jawaban yang memuat angka, tautan, atau rujukan asing', () => {
    const refs = new Map([
      ['M1', 'incident-1'],
      ['M2', 'incident-2']
    ])
    const parsed = parseAnalysisResponse(
      JSON.stringify({
        summary: 'Dahulukan toko yang banyak batal \u2014 karena berisiko.',
        items: [
          { ref: 'M1', cause: 'Kasir mungkin salah input', action: 'Tanyakan ke pemilik toko' },
          { ref: 'M2', cause: 'Rugi 5 juta rupiah', action: 'Buka https://contoh.test' },
          { ref: 'M9', cause: 'Tidak ada di daftar', action: 'Abaikan saja masalah ini' }
        ]
      }),
      refs
    )
    expect(parsed.summary).toBe('Dahulukan toko yang banyak batal, karena berisiko.')
    expect(parsed.analyses).toEqual([
      {
        incidentId: 'incident-1',
        cause: 'Kasir mungkin salah input',
        action: 'Tanyakan ke pemilik toko'
      }
    ])
    expect(parseAnalysisResponse('bukan json', refs)).toEqual({ summary: null, analyses: [] })
  })
})

describe('teks untuk admin', () => {
  it('merangkum dari aturan saat AI tidak dipakai', () => {
    expect(buildRuleSummary([])).toContain('Tidak ada masalah terbuka')
    expect(buildRuleSummary([makeIncident({ severity: 'critical' })])).toBe(
      '1 masalah masih terbuka, 1 di antaranya kritis. Dahulukan: 30% transaksi Kopi Senja dibatalkan.'
    )
  })

  it('menulis email dengan judul, langkah, dan tautan pemantauan', async () => {
    const email = await buildPlatformAlertEmail({
      to: 'admin@nadi.test',
      ...PlatformAlertEmail.PreviewProps
    })
    expect(email.subject).toBe('Kritis: 2 masalah perlu kamu cek di Nadi')
    expect(email.html).toContain('https://nadi.app/dasbor/admin/pemantauan')
    expect(email.text).toContain('Langkah pertama')
    expect(email.html).not.toContain('\u2014')
  })
})
