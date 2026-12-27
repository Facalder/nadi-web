import 'server-only'
import type { SearchIntent } from '@/shared/search-query'

export type GlobalSearchDomain =
  | 'products'
  | 'customers'
  | 'transactions'
  | 'suppliers'
  | 'promos'
  | 'members'
  | 'cashflow'

export type GlobalSearchHitDto = {
  id: string
  domain: GlobalSearchDomain
  title: string
  subtitle: string
  badge?: string
  queryParam: string
  score: number
}

export type GlobalSearchGroupDto = {
  domain: GlobalSearchDomain
  label: string
  items: GlobalSearchHitDto[]
}

export type GlobalSearchResultDto = {
  query: string
  intent: SearchIntent
  groups: GlobalSearchGroupDto[]
}

export type GlobalSearchQueryInput = {
  q: string
  limit: number
}

export type WorkspaceSearchBatchInput = {
  workspaceId: string
  patterns: readonly string[]
  phoneLikePattern: string | null
  domains: readonly GlobalSearchDomain[]
  candidateLimit: number
}

export type WorkspaceSearchBatchResult = {
  products: Array<{
    id: string
    name: string
    sku: string | null
    category: string
    sellPriceIdr: number
    stockQty: number
    minStockThreshold: number
    isActive: boolean
  }>
  customers: Array<{
    id: string
    fullName: string
    phone: string | null
    maskCode: string
    totalVisits: number
  }>
  transactions: Array<{
    id: string
    receiptNo: string
    queueNumber: number | null
    customerNameSnapshot: string | null
    totalIdr: number
    status: string
  }>
  suppliers: Array<{
    id: string
    name: string
    contactName: string | null
    phone: string | null
  }>
  promos: Array<{
    id: string
    code: string
    name: string
    promoType: string
    isActive: boolean
  }>
  members: Array<{
    id: string
    name: string
    email: string
    employeeCode: string | null
    jobTitle: string | null
  }>
  cashflow: Array<{
    id: string
    entryType: string
    category: string
    description: string | null
    amountIdr: number
  }>
}
