import 'server-only'
import { redactFreeTextPii } from '@/server/modules/hitl/hitl-pii-redactor'
import type { GeneratedProposalDraft } from '@/server/modules/hitl/hitl.types'
import { formatIdr } from '@/shared/format'
import { hasPermission } from '@/shared/permissions'
import type { StarterDataSeedPayload, StarterSeedProduct } from '@/shared/starter-seed-schemas'
import type { ParsedChatAction } from './chat-action-schema'
import { convertRecipeUnit } from './chat-catalog-units'
import type { ChatStoreContext } from './chat-context'
import { verifySupplier, type ChatGrounding } from './chat-supplier-artifacts'

type MenuAction = Extract<ParsedChatAction, { kind: 'create_menu' }>

type Plan = {
  products: StarterSeedProduct[]
  recipes: StarterDataSeedPayload['recipes']
  completed: string[]
  reused: string[]
  skipped: string[]
}

type Product = ChatStoreContext['products'][number]

type Draft = Plan & {
  known: Map<string, Product>
  materials: Map<string, StarterSeedProduct>
  skus: Set<string>
}

const MAX_MATERIALS = 30
const MAX_RECIPES = 60
const key = (value: string) => value.trim().toLowerCase()
const clean = (value: string, max: number) => redactFreeTextPii(value).trim().slice(0, max)

function toSku(prefix: string, name: string, taken: Set<string>): string {
  const base = `${prefix}-${name}`
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 28)
  let sku = base
  for (let suffix = 2; taken.has(sku); suffix += 1) sku = `${base}-${suffix}`
  taken.add(sku)
  return sku
}

function resolveMaterial(draft: Draft, line: MenuAction['menus'][number]['ingredients'][number]) {
  const ingredient = clean(line.name, 100)
  const planned = draft.materials.get(key(ingredient))
  if (planned) return planned
  if (draft.materials.size >= MAX_MATERIALS) return null
  const existing = draft.known.get(key(ingredient))
  if (existing && existing.itemType !== 'raw_material') return null
  if (existing) draft.reused.push(existing.name)
  const material: StarterSeedProduct = {
    sku: toSku('BHN', ingredient, draft.skus),
    name: existing?.name ?? ingredient,
    category: 'Bahan Baku',
    itemType: 'raw_material',
    unit: existing?.unit ?? line.unit,
    requiresKitchen: false,
    sellPriceIdr: 0,
    costPriceIdr: existing?.costPriceIdr ?? line.costPerUnitIdr,
    stockQty: existing?.stockQty ?? 0,
    minStockThreshold: 5
  }
  draft.materials.set(key(ingredient), material)
  return material
}

function planRecipe(draft: Draft, menu: MenuAction['menus'][number], productSku: string): number {
  let costPriceIdr = 0
  for (const line of menu.ingredients) {
    const material = resolveMaterial(draft, line)
    if (!material || draft.recipes.length >= MAX_RECIPES) continue
    const converted = convertRecipeUnit(line.qty, line.unit, material.unit)
    const isMassVolCross =
      (line.unit === 'gram' && material.unit === 'ml') ||
      (line.unit === 'ml' && material.unit === 'gram')
    const qty = converted.ok ? converted.qty : isMassVolCross ? Math.round(line.qty) : null
    if (!qty || qty < 1) continue
    costPriceIdr += material.costPriceIdr * qty
    draft.recipes.push({ productSku, ingredientSku: material.sku, qtyRequired: qty })
  }
  return costPriceIdr
}

function planMenu(draft: Draft, menu: MenuAction['menus'][number]): void {
  const requested = clean(menu.name, 100)
  const existing = draft.known.get(key(requested))
  if (existing && (existing.itemType !== 'finished_good' || existing.hasRecipe)) {
    draft.skipped.push(existing.name)
    return
  }
  const name = existing?.name ?? requested
  const productSku = toSku('MENU', name, draft.skus)
  const costPriceIdr = planRecipe(draft, menu, productSku)
  if (existing) draft.completed.push(name)
  draft.products.push({
    sku: productSku,
    name,
    category: clean(existing?.category ?? menu.category, 60),
    itemType: 'finished_good',
    unit: existing?.unit ?? 'porsi',
    requiresKitchen: menu.requiresKitchen,
    sellPriceIdr: existing?.sellPriceIdr ?? menu.sellPriceIdr,
    costPriceIdr,
    stockQty: 0,
    minStockThreshold: 0,
    ...(existing ? { completeRecipe: true } : {})
  })
}

function planMenus(action: MenuAction, ctx: ChatStoreContext): Plan {
  const draft: Draft = {
    products: [],
    recipes: [],
    completed: [],
    reused: [],
    skipped: [],
    known: new Map(ctx.products.map((item) => [key(item.name), item])),
    materials: new Map(),
    skus: new Set()
  }
  for (const menu of action.menus) planMenu(draft, menu)
  draft.products.push(...draft.materials.values())
  return draft
}

function describePlan(plan: Plan, menus: StarterSeedProduct[], unverified: boolean): string {
  const costs = menus.map((item) => `${item.name} ${formatIdr(item.costPriceIdr)}`).join(', ')
  return [
    `Bahan dan resep disimpan sekaligus setelah kamu setujui. Perkiraan modal ${costs}.`,
    'Harga dan takaran masih perkiraan, periksa dulu sebelum menyetujui.',
    plan.completed.length > 0
      ? `${plan.completed.join(', ')} sudah ada, jadi harganya tidak diubah. Setelah resep terpasang, stoknya dihitung dari stok bahan, sehingga bisa tampak habis sampai stok bahan diisi.`
      : '',
    plan.reused.length > 0 ? `Bahan yang sudah ada dipakai lagi: ${plan.reused.join(', ')}.` : '',
    plan.skipped.length > 0 ? `Sudah lengkap, tidak dibuat ulang: ${plan.skipped.join(', ')}.` : '',
    unverified ? 'Pemasok baru tidak disertakan karena belum ada sumber yang bisa dipercaya.' : ''
  ]
    .filter(Boolean)
    .join(' ')
}

export function buildMenuCreateArtifact(
  action: MenuAction,
  ctx: ChatStoreContext,
  grounding: ChatGrounding
): {
  proposal?: GeneratedProposalDraft & { id: string }
  extraNote?: string
  replyOverride?: string
} {
  if (
    !hasPermission(ctx.permissions, 'products:manage') ||
    !hasPermission(ctx.permissions, 'ai:approve_draft')
  ) {
    return { extraNote: 'Jabatanmu belum memiliki izin menyiapkan menu baru.' }
  }
  const plan = planMenus(action, ctx)
  const menus = plan.products.filter((item) => item.itemType === 'finished_good')
  if (menus.length === 0) {
    return {
      replyOverride: `${plan.skipped.join(', ')} sudah ada dan resepnya sudah lengkap, jadi tidak ada yang saya buat. Sebutkan menu lain, atau minta saya cek stok bahannya.`
    }
  }
  const canSuppliers = hasPermission(ctx.permissions, 'suppliers:manage')
  const registered = new Set(ctx.supplierNames.map(key))
  const suppliers = canSuppliers
    ? (action.suppliers ?? [])
        .flatMap((item) => verifySupplier(item, grounding) ?? [])
        .filter((item) => !registered.has(key(item.name)))
        .slice(0, 5)
    : []
  const names = menus.map((item) => item.name)
  const unverified = (action.suppliers?.length ?? 0) > 0 && suppliers.length === 0
  const created = names.filter((name) => !plan.completed.includes(name))
  const title =
    created.length > 0
      ? `Menu baru: ${created.join(', ')}`
      : `Lengkapi resep: ${plan.completed.join(', ')}`
  return {
    proposal: {
      id: crypto.randomUUID(),
      riskTier: 2,
      actionType: 'starter_data_seed',
      dedupeKey: `chat:menu:${menus
        .map((item) => item.sku)
        .sort((a, b) => a.localeCompare(b))
        .join(',')}`.slice(0, 120),
      title: title.slice(0, 120),
      rationaleSummary: describePlan(plan, menus, unverified),
      maskedEvidenceRefs: ['chat'],
      estimatedImpactIdr: 0,
      proposedPayload: {
        businessLabel: ctx.businessLabel,
        products: plan.products,
        recipes: plan.recipes,
        suppliers
      },
      targetEntityType: null,
      targetEntityId: null,
      expectedTargetVersion: null
    }
  }
}
