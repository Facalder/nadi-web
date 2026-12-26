import type { BusinessType, WorkspaceStatus } from '@/shared/enums'
import type { SearchIntent } from '@/shared/search-query'

export type GlobalSearchDomain =
  | 'products'
  | 'customers'
  | 'transactions'
  | 'suppliers'
  | 'promos'
  | 'members'
  | 'cashflow'

export type GlobalSearchHit = {
  id: string
  domain: GlobalSearchDomain
  title: string
  subtitle: string
  badge?: string
  queryParam: string
  score: number
}

export type GlobalSearchGroup = {
  domain: GlobalSearchDomain
  label: string
  items: GlobalSearchHit[]
}

export type GlobalSearchResult = {
  query: string
  intent: SearchIntent
  groups: GlobalSearchGroup[]
}

export type AdminSearchWorkspaceHit = {
  id: string
  name: string
  slug: string
  ownerEmail: string
  status: WorkspaceStatus
  businessType: BusinessType
  score: number
}

export type AdminSearchUserHit = {
  id: string
  name: string
  email: string
  role: string
  score: number
}

export type AdminSearchResult = {
  query: string
  workspaces: AdminSearchWorkspaceHit[]
  users: AdminSearchUserHit[]
}
