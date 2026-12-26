import { describe, expect, it } from 'vitest'
import { parseLlmScanOutput } from '@/server/modules/hitl/hitl-analyzer'
import {
  computeAutoSnoozeState,
  redactFreeTextPii,
  resolveActorApprovalLimits
} from '@/server/modules/hitl/hitl-pii-redactor'

describe('HITL PII redactor, auto-snooze, dan batas delegasi', () => {
  it('menyensor nomor telepon Indonesia, email, dan alamat jalan', () => {
    const raw =
      'Hubungi Budi di 0812-3456-7890 atau budi@kopi.id di Jl. Sudirman No 10, promo Kopi 250gr.'
    const sanitized = redactFreeTextPii(raw)

    expect(sanitized).toContain('[NO_HP_MASKED]')
    expect(sanitized).toContain('[EMAIL_MASKED]')
    expect(sanitized).toContain('[ALAMAT_MASKED]')
    expect(sanitized).toContain('Kopi 250gr')
    expect(sanitized).not.toContain('0812-3456-7890')
    expect(sanitized).not.toContain('budi@kopi.id')

    const normalSentence = 'Jalan otomatis setiap pagi agar operasional toko jalan lancar.'
    expect(redactFreeTextPii(normalSentence)).toBe(normalSentence)
  })

  it('mengaktifkan auto-snooze hanya pada scan otomatis jika 3 proposal terakhir expired >= 14 hari', () => {
    const now = new Date('2026-12-22T12:00:00.000Z')
    const staleDate = new Date('2026-12-01T12:00:00.000Z')
    const recentDate = new Date('2026-12-18T12:00:00.000Z')

    expect(
      computeAutoSnoozeState({
        triggerType: 'proactive_scan',
        recentProposalStatuses: ['expired', 'expired', 'expired'],
        lastActivityAt: staleDate,
        now
      })
    ).toBe(true)

    expect(
      computeAutoSnoozeState({
        triggerType: 'manual',
        recentProposalStatuses: ['expired', 'expired', 'expired'],
        lastActivityAt: staleDate,
        now
      })
    ).toBe(false)

    expect(
      computeAutoSnoozeState({
        triggerType: 'scheduled_daily',
        recentProposalStatuses: ['expired', 'expired', 'executed'],
        lastActivityAt: staleDate,
        now
      })
    ).toBe(false)

    expect(
      computeAutoSnoozeState({
        triggerType: 'proactive_scan',
        recentProposalStatuses: ['expired', 'expired', 'expired'],
        lastActivityAt: recentDate,
        now
      })
    ).toBe(false)
  })

  it('menghitung batas delegasi PO dan diskon berdasarkan peran owner vs manager', () => {
    const policy = {
      maxPoAmountIdr: 5_000_000,
      maxDiscountPercent: 30,
      managerMaxPoAmountIdr: 1_000_000,
      managerMaxDiscountPercent: 15
    }

    const baseCtx = {
      workspaceId: 'ws-1',
      workspaceName: 'Kopi',
      workspaceSlug: 'kopi',
      workspaceLogoUrl: null,
      workspaceStatus: 'active' as const,
      memberId: 'm-1',
      roleId: 'r-1',
      roleSlug: 'owner',
      roleName: 'Pemilik',
      effectivePermissions: []
    }

    expect(
      resolveActorApprovalLimits(
        { ...baseCtx, systemKey: 'owner', maxPoAmountIdr: null, maxDiscountPercent: null },
        policy
      )
    ).toEqual({ maxPoAmountIdr: 5_000_000, maxDiscountPercent: 30 })

    expect(
      resolveActorApprovalLimits(
        {
          ...baseCtx,
          systemKey: 'manager',
          roleSlug: 'manager',
          maxPoAmountIdr: 2_500_000,
          maxDiscountPercent: null
        },
        policy
      )
    ).toEqual({ maxPoAmountIdr: 2_500_000, maxDiscountPercent: 15 })
  })

  it('memparsing output JSON scan LLM dan mengabaikan teks rusak', () => {
    expect(parseLlmScanOutput('bukan json valid')).toBeNull()

    const parsed = parseLlmScanOutput(
      '{"insights":[{"insightType":"stockout_warning","healthStatus":"attention","severity":"warning","title":"Stok Tipis 081234567890","summaryText":"Segera pesan","metrics":{"qty":2}}],"proposals":[{"riskTier":2,"actionType":"price_change_apply","dedupeKey":"price:p1","title":"Naik Harga","rationaleSummary":"Margin rendah","proposedPayload":{"productId":"p1","newSellPriceIdr":22000}}]}'
    )
    expect(parsed?.insights).toHaveLength(1)
    expect(parsed?.insights[0]?.title).toContain('[NO_HP_MASKED]')
    expect(parsed?.proposals).toHaveLength(1)
    expect(parsed?.proposals[0]?.actionType).toBe('price_change_apply')
  })
})
