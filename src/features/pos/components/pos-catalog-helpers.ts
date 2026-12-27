import type { PosProductItem } from '../types'

export function filterPosProducts(
  sellable: readonly PosProductItem[],
  activeCategory: string,
  allCategory: string,
  search: string
): PosProductItem[] {
  const q = search.trim().toLowerCase()
  return sellable.filter((item) => {
    if (activeCategory !== allCategory && item.category.trim() !== activeCategory) return false
    if (!q) return true
    return (
      item.name.toLowerCase().includes(q) ||
      (item.sku?.toLowerCase().includes(q) ?? false) ||
      item.category.toLowerCase().includes(q)
    )
  })
}

export function getOrderedCategories(
  sellable: readonly PosProductItem[],
  categoryOrder: readonly { name: string }[]
): string[] {
  const set = new Set<string>()
  for (const item of sellable) {
    if (item.category.trim()) set.add(item.category.trim())
  }
  const ordered = categoryOrder.map((item) => item.name).filter((name) => set.delete(name))
  return [...ordered, ...Array.from(set).sort((a, b) => a.localeCompare(b, 'id'))]
}
