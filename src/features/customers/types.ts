import type { CustomerSegment } from '@/shared/enums'

export type CustomerItem = {
  id: string
  maskCode: string
  fullName: string
  phone: string | null
  email: string | null
  address: string | null
  segmentTag: CustomerSegment
  totalOrdersCount: number
  totalSpentIdr: number
  lastTransactionAt: string | null
  doNotContact: boolean
  createdAt: string
}

export type CustomerSavePayload = {
  fullName: string
  phone?: string | null
  email?: string | null
  address?: string | null
  segmentTag: CustomerSegment
  doNotContact?: boolean
}
