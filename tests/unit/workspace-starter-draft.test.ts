import { describe, expect, it, vi } from 'vitest'
import {
  generateStarterMenuDraft,
  parseStarterDraftOutput
} from '@/server/modules/workspace/workspace-starter-draft.service'
import { STARTER_PRODUCT_TEMPLATES } from '@/shared/starter-templates'

const FENCED_SAMPLE = [
  'Berikut rancangannya:',
  '```json',
  JSON.stringify({
    items: [
      {
        sku: 'dimsum ayam!',
        name: 'Dimsum Ayam 081234567890',
        category: 'Kukus',
        itemType: 'finished_good',
        unit: 'porsi',
        requiresKitchen: true,
        sellPriceIdr: 18200,
        costPriceIdr: 25000,
        stockQty: 30,
        minStockThreshold: 8
      },
      {
        sku: 'DIMSUM-AYAM',
        name: 'Hakau Udang',
        category: 'Kukus',
        itemType: 'finished_good',
        unit: 'porsi',
        requiresKitchen: true,
        sellPriceIdr: 500,
        costPriceIdr: 2000,
        stockQty: 20,
        minStockThreshold: 5
      },
      {
        sku: 'SAUS',
        name: 'Minyak Cabai',
        category: 'Bahan Baku',
        itemType: 'raw_material',
        unit: 'ml',
        requiresKitchen: false,
        sellPriceIdr: 12000,
        costPriceIdr: 5000,
        stockQty: 500,
        minStockThreshold: 100
      }
    ]
  }),
  '```'
].join('\n')

const SPLIT_AI_OUTPUT = JSON.stringify({
  menus: [
    {
      sku: 'DIMSUM-ORI',
      name: 'Dimsum Ayam Original',
      category: 'Dimsum Kukus',
      unit: 'porsi',
      requiresKitchen: true,
      sellPriceIdr: 20000,
      costPriceIdr: 9000,
      stockQty: 30,
      minStockThreshold: 8
    },
    {
      sku: 'ES-LECI',
      name: 'Es Teh Leci',
      category: 'Minuman',
      unit: 'pcs',
      requiresKitchen: true,
      sellPriceIdr: 10000,
      costPriceIdr: 3500,
      stockQty: 40,
      minStockThreshold: 10
    }
  ],
  ingredients: [
    {
      sku: 'AYAM-GILING',
      name: 'Daging Ayam Giling',
      unit: 'gram',
      sellPriceIdr: 15000,
      costPriceIdr: 85,
      stockQty: 3000,
      minStockThreshold: 800
    }
  ]
})

describe('parseStarterDraftOutput', () => {
  it('parses fenced JSON and applies deterministic price, SKU, and PII guardrails', () => {
    const items = parseStarterDraftOutput(FENCED_SAMPLE)
    expect(items).toHaveLength(3)
    expect(items[0]).toMatchObject({
      sku: 'DIMSUM-AYAM',
      name: 'Dimsum Ayam [NO_HP_MASKED]',
      sellPriceIdr: 18000,
      costPriceIdr: 17500
    })
    expect(items[1]).toMatchObject({ sku: 'DIMSUM-AYAM-2', sellPriceIdr: 1000, costPriceIdr: 500 })
    expect(items[2]).toMatchObject({
      sku: 'BHN-SAUS',
      itemType: 'raw_material',
      category: 'Bahan Baku',
      requiresKitchen: false,
      sellPriceIdr: 0,
      costPriceIdr: 5000
    })
  })

  it('separates menus and ingredients arrays with strict finished_good vs raw_material rules', () => {
    const items = parseStarterDraftOutput(SPLIT_AI_OUTPUT)
    expect(items).toHaveLength(3)
    expect(items.filter((i) => i.itemType === 'finished_good')).toHaveLength(2)
    expect(items[2]).toMatchObject({
      sku: 'BHN-AYAM-GILING',
      itemType: 'raw_material',
      category: 'Bahan Baku',
      unit: 'gram',
      requiresKitchen: false,
      sellPriceIdr: 0,
      costPriceIdr: 85
    })
  })
})

describe('generateStarterMenuDraft', () => {
  it('redacts PII from input before calling LLM and returns source=ai on valid output', async () => {
    const generateText = vi.fn().mockResolvedValue({
      text: SPLIT_AI_OUTPUT,
      modelId: 'test-model',
      finishReason: 'stop',
      usedWebSearch: false,
      usage: { inputTokens: 10, outputTokens: 20, totalTokens: 30 }
    })

    const result = await generateStarterMenuDraft(
      {
        businessTypeLabel: 'Kedai Dimsum owner@example.com',
        workspaceName: 'Dimsum Jl. Sudirman No. 12'
      },
      undefined,
      { generateText }
    )
    expect(generateText).toHaveBeenCalledTimes(1)
    const callPrompt = generateText.mock.calls[0]?.[0]?.prompt as string
    expect(callPrompt).not.toContain('owner@example.com')
    expect(callPrompt).toContain('[EMAIL_MASKED]')
    expect(result.source).toBe('ai')
    expect(result.items).toHaveLength(3)
    expect(result.items.filter((i) => i.itemType === 'raw_material')).toHaveLength(1)
  })

  it('falls back to default templates when LLM throws or returns insufficient items', async () => {
    const onWarn = vi.fn()
    const failing = vi.fn().mockRejectedValue(new Error('timeout'))
    const fromFailure = await generateStarterMenuDraft(
      { businessTypeLabel: 'Sate Taichan' },
      undefined,
      { generateText: failing, onWarn }
    )
    expect(fromFailure.source).toBe('fallback')
    expect(fromFailure.items).toEqual(STARTER_PRODUCT_TEMPLATES.other_fnb)

    const tooShort = vi.fn().mockResolvedValue({
      text: '{"items":[]}',
      modelId: 'test-model',
      finishReason: 'stop',
      usedWebSearch: false,
      usage: { inputTokens: 10, outputTokens: 2, totalTokens: 12 }
    })
    const fromEmpty = await generateStarterMenuDraft(
      { businessTypeLabel: 'Sate Taichan' },
      undefined,
      { generateText: tooShort, onWarn }
    )
    expect(fromEmpty.source).toBe('fallback')
    expect(fromEmpty.items).toHaveLength(STARTER_PRODUCT_TEMPLATES.other_fnb.length)
    expect(onWarn).toHaveBeenCalledTimes(2)

    const withoutLogger = await generateStarterMenuDraft(
      { businessTypeLabel: 'Sate Taichan' },
      undefined,
      { generateText: failing }
    )
    expect(withoutLogger.source).toBe('fallback')
  })
})
