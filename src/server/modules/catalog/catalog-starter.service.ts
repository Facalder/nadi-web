import 'server-only'
import { NotFoundError } from '@/server/api/errors'
import { bumpModuleCache, requireActiveWorkspace, requireDb } from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import { loadCategoryNameResolver } from '@/server/db/product-category-helpers'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import { findWorkspaceBusinessType, listActiveSkusInWorkspace } from './catalog-product-queries'
import { STARTER_PRODUCT_TEMPLATES } from './catalog-starter-templates'
import { seedStarterProductsBatch } from './catalog-stock-mutations'
import type { StarterTemplateSeedResultDto } from './catalog.types'

export async function seedStarterCatalogTemplates(
  actor: AuthActor,
  bindings: RuntimeBindings,
  options?: { excludeSkus?: string[] }
): Promise<StarterTemplateSeedResultDto> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const businessType = await findWorkspaceBusinessType(db, workspace.workspaceId)
  if (!businessType) {
    throw new NotFoundError('Toko tidak ditemukan')
  }
  const templates = STARTER_PRODUCT_TEMPLATES[businessType]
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
      category: resolveCategory(tpl.category),
      id: crypto.randomUUID()
    }))

  await seedStarterProductsBatch(db, {
    workspaceId: workspace.workspaceId,
    items: toInsert,
    actorId: actor.userId,
    now: new Date()
  })
  await bumpModuleCache('catalog', bindings)
  return { insertedCount: toInsert.length, skippedCount: templates.length - toInsert.length }
}
