import 'server-only'
import { NotFoundError } from '@/server/api/errors'
import { requireActiveWorkspace, requireDb } from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import { loadCategoryNameResolver } from '@/server/db/product-category-helpers'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import { redactFreeTextPii } from '@/server/modules/hitl/hitl-pii-redactor'
import { starterSeedProductSchema, type StarterSeedProduct } from '@/shared/starter-seed-schemas'
import { findWorkspaceBusinessType, listActiveSkusInWorkspace } from './catalog-product-queries'
import { STARTER_PRODUCT_TEMPLATES } from './catalog-starter-templates'
import { seedStarterProductsBatch } from './catalog-stock-mutations'
import type { StarterTemplateSeedResultDto } from './catalog.types'

function sanitizeCustomItems(rawItems: readonly StarterSeedProduct[]): StarterSeedProduct[] {
  const seenSkus = new Set<string>()
  const result: StarterSeedProduct[] = []
  for (const item of rawItems) {
    const cleanName = redactFreeTextPii(item.name).trim().slice(0, 100)
    const cleanCategory = redactFreeTextPii(item.category).trim().slice(0, 60)
    const isRaw = item.itemType === 'raw_material'
    const parsed = starterSeedProductSchema.safeParse({
      ...item,
      name: cleanName,
      category: isRaw ? 'Bahan Baku' : cleanCategory.length >= 2 ? cleanCategory : 'Menu',
      requiresKitchen: isRaw ? false : item.requiresKitchen,
      sellPriceIdr: isRaw ? 0 : item.sellPriceIdr
    })
    if (!parsed.success || seenSkus.has(parsed.data.sku)) continue
    seenSkus.add(parsed.data.sku)
    result.push(parsed.data)
  }
  return result
}

export async function seedStarterCatalogTemplates(
  actor: AuthActor,
  bindings: RuntimeBindings,
  options?: { excludeSkus?: string[]; customItems?: StarterSeedProduct[] }
): Promise<StarterTemplateSeedResultDto> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const businessType = await findWorkspaceBusinessType(db, workspace.workspaceId)
  if (!businessType) {
    throw new NotFoundError('Toko tidak ditemukan')
  }
  const customTemplates =
    businessType === 'other_fnb' && options?.customItems && options.customItems.length > 0
      ? sanitizeCustomItems(options.customItems)
      : null
  const templates =
    customTemplates && customTemplates.length > 0
      ? customTemplates
      : STARTER_PRODUCT_TEMPLATES[businessType]
  const excludedSkus = new Set((options?.excludeSkus ?? []).map((sku) => sku.trim().toUpperCase()))
  const existingSkus = new Set(
    (await listActiveSkusInWorkspace(db, workspace.workspaceId))
      .map((row) => row.sku)
      .filter((sku): sku is string => Boolean(sku))
  )
  const resolveCategory = await loadCategoryNameResolver(db, workspace.workspaceId)
  const toInsert = templates
    .filter((tpl) => !excludedSkus.has(tpl.sku) && !existingSkus.has(tpl.sku))
    .map((tpl) => ({
      ...tpl,
      category: resolveCategory(tpl.category, tpl.itemType),
      id: crypto.randomUUID()
    }))

  await seedStarterProductsBatch(db, {
    workspaceId: workspace.workspaceId,
    items: toInsert,
    actorId: actor.userId,
    now: new Date()
  })
  return { insertedCount: toInsert.length, skippedCount: templates.length - toInsert.length }
}
