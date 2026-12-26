import { PRODUCT_UNIT_LABELS } from '@/shared/format'
import {
  starterDataSeedPayloadSchema,
  type StarterDataSeedPayload
} from '@/shared/starter-seed-schemas'
import type { ProposalItem } from '../types'

export type OrderLine = {
  productId: string
  productName: string
  unit: string
  qtyOrdered: number
  unitCostIdr: number
}

export const readText = (value: unknown): string => (typeof value === 'string' ? value : '')

export const readNumber = (value: unknown): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : 0

export const unitLabel = (unit: string): string =>
  (PRODUCT_UNIT_LABELS as Record<string, string>)[unit] ?? unit

export function readOrderLines(payload: ProposalItem['proposedPayload']): OrderLine[] {
  if (!Array.isArray(payload.items)) return []
  return payload.items.map((entry: unknown) => {
    const line = (entry ?? {}) as Record<string, unknown>
    return {
      productId: readText(line.productId),
      productName: readText(line.productName) || 'Bahan',
      unit: readText(line.unit),
      qtyOrdered: readNumber(line.qtyOrdered),
      unitCostIdr: readNumber(line.unitCostIdr)
    }
  })
}

export function previewMessage(
  item: Pick<ProposalItem, 'proposedPayload' | 'customerName'>
): string {
  const template = readText(item.proposedPayload.messageTemplate)
  return item.customerName
    ? template.replaceAll('{nama}', item.customerName.trim().split(/\s+/)[0] ?? '')
    : template.replaceAll(' {nama}', '')
}

export function readStarterSeedPayload(
  payload: ProposalItem['proposedPayload']
): StarterDataSeedPayload | null {
  const parsed = starterDataSeedPayloadSchema.safeParse(payload)
  return parsed.success ? parsed.data : null
}

export type EditableKind = 'order' | 'price' | 'promo' | 'message' | 'starter_seed'

export function editableKind(item: ProposalItem): EditableKind | null {
  switch (item.actionType) {
    case 'po_issue':
    case 'po_draft':
      return readOrderLines(item.proposedPayload).length > 0 ? 'order' : null
    case 'price_change_apply':
      return 'price'
    case 'promo_draft':
    case 'promo_activate':
    case 'bundle_draft':
      return readText(item.proposedPayload.promoId) ? null : 'promo'
    case 'customer_followup_draft':
    case 'customer_blast_simulate':
      return 'message'
    case 'starter_data_seed':
      return readStarterSeedPayload(item.proposedPayload) ? 'starter_seed' : null
    default:
      return null
  }
}
