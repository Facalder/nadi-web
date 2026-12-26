import { formatNumberId } from './format'

export type StockShortage = {
  productId: string
  name: string
  unit: string
  available: number
  needed: number
  menuIds: string[]
}

export function describeShortage(shortage: StockShortage): string {
  const left = `${formatNumberId(shortage.available)} ${shortage.unit}`
  const wanted = `${formatNumberId(shortage.needed)} ${shortage.unit}`
  const ownStock = shortage.menuIds.length === 1 && shortage.menuIds[0] === shortage.productId
  return ownStock
    ? `${shortage.name} tinggal ${left}, diminta ${wanted}`
    : `Bahan ${shortage.name} tinggal ${left}, perlu ${wanted}`
}

export function describeShortages(shortages: readonly StockShortage[]): string {
  return `Stok tidak cukup. ${shortages.map(describeShortage).join('. ')}.`
}
