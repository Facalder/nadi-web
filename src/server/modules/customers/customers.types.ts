import 'server-only'
import type { CustomerSegment } from '@/shared/enums'

export type CustomerDto = {
  id: string
  workspaceId: string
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
  updatedAt: string
}

export type CustomerMaskedDto = {
  id: string
  maskCode: string
  segmentTag: CustomerSegment
  totalOrdersCount: number
  totalSpentIdr: number
  lastTransactionAt: string | null
}

export type CreateCustomerInput = {
  fullName: string
  phone?: string | null
  email?: string | null
  address?: string | null
  segmentTag?: CustomerSegment
}

export type UpdateCustomerInput = {
  fullName?: string
  phone?: string | null
  email?: string | null
  address?: string | null
  segmentTag?: CustomerSegment
  doNotContact?: boolean
}

export type ListCustomersQuery = {
  cursor?: string
  limit?: number
  q?: string
  segmentTag?: CustomerSegment
  archived?: boolean
}
