import 'server-only'
import { requireActiveWorkspace, requireDb } from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import { formatIdr } from '@/shared/format'
import { hasPermission, type Permission } from '@/shared/permissions'
import { maskPhoneLast4 } from '@/shared/phone'
import {
  buildTokenLikePatterns,
  detectSearchIntent,
  escapeSqlLike,
  normalizePhoneSearchFragment,
  sanitizeSearchText,
  scoreFieldMatch,
  tokenizeSearchQuery,
  type SearchIntent
} from '@/shared/search-query'
import { runWorkspaceSearchBatch } from './search.repository'
import type {
  GlobalSearchDomain,
  GlobalSearchGroupDto,
  GlobalSearchHitDto,
  GlobalSearchQueryInput,
  GlobalSearchResultDto,
  WorkspaceSearchBatchResult
} from './search.types'

const DOMAIN_PERMISSIONS: ReadonlyArray<{ domain: GlobalSearchDomain; permission: Permission }> = [
  { domain: 'products', permission: 'products:read' },
  { domain: 'customers', permission: 'customers:read' },
  { domain: 'transactions', permission: 'pos:transact' },
  { domain: 'suppliers', permission: 'suppliers:read' },
  { domain: 'promos', permission: 'promos:read' },
  { domain: 'members', permission: 'members:read' },
  { domain: 'cashflow', permission: 'cashflow:read' }
]

const INTENT_ORDER: Record<SearchIntent, readonly GlobalSearchDomain[]> = {
  transaction: [
    'transactions',
    'customers',
    'products',
    'cashflow',
    'suppliers',
    'promos',
    'members'
  ],
  customer: ['customers', 'transactions', 'suppliers', 'members', 'products', 'promos', 'cashflow'],
  product: ['products', 'promos', 'suppliers', 'transactions', 'customers', 'cashflow', 'members'],
  general: ['products', 'customers', 'transactions', 'suppliers', 'promos', 'members', 'cashflow']
}

const DOMAIN_LABELS: Record<GlobalSearchDomain, string> = {
  products: 'Menu & Bahan',
  customers: 'Pelanggan',
  transactions: 'Transaksi',
  suppliers: 'Pemasok',
  promos: 'Promo',
  members: 'Karyawan',
  cashflow: 'Uang Masuk & Keluar'
}

function rankAndTrim(items: GlobalSearchHitDto[], limit: number): GlobalSearchHitDto[] {
  return items.sort((a, b) => b.score - a.score).slice(0, limit)
}

function mapBatchToGroups(
  batch: WorkspaceSearchBatchResult,
  query: string,
  tokens: readonly string[],
  intent: SearchIntent,
  limit: number
): GlobalSearchGroupDto[] {
  const byDomain: Record<GlobalSearchDomain, GlobalSearchHitDto[]> = {
    products: rankAndTrim(
      batch.products.map((p) => {
        const low = p.stockQty <= p.minStockThreshold
        const base = scoreFieldMatch(query, tokens, p.name, p.sku ?? p.category)
        return {
          id: p.id,
          domain: 'products',
          title: p.name,
          subtitle: `${formatIdr(p.sellPriceIdr)} · Stok ${p.stockQty}${p.sku ? ` · ${p.sku}` : ''}`,
          badge: !p.isActive ? 'Nonaktif' : low ? 'Stok menipis' : undefined,
          queryParam: p.sku ?? p.name,
          score: base + (p.isActive ? 5 : 0)
        }
      }),
      limit
    ),
    customers: rankAndTrim(
      batch.customers.map((c) => {
        const phoneHint = maskPhoneLast4(c.phone)
        return {
          id: c.id,
          domain: 'customers',
          title: c.fullName,
          subtitle: `${c.maskCode}${phoneHint ? ` · ${phoneHint}` : ''} · ${c.totalVisits}× belanja`,
          queryParam: c.maskCode || c.fullName,
          score: scoreFieldMatch(query, tokens, c.fullName, `${c.maskCode} ${c.phone ?? ''}`)
        }
      }),
      limit
    ),
    transactions: rankAndTrim(
      batch.transactions.map((t) => ({
        id: t.id,
        domain: 'transactions',
        title: t.receiptNo,
        subtitle: `${formatIdr(t.totalIdr)}${t.customerNameSnapshot ? ` · ${t.customerNameSnapshot}` : ''}${t.queueNumber ? ` · Antrean #${t.queueNumber}` : ''}`,
        badge: t.status === 'voided' ? 'Dibatalkan' : undefined,
        queryParam: t.receiptNo,
        score: scoreFieldMatch(
          query,
          tokens,
          t.receiptNo,
          `${t.customerNameSnapshot ?? ''} ${t.queueNumber ?? ''}`
        )
      })),
      limit
    ),
    suppliers: rankAndTrim(
      batch.suppliers.map((s) => ({
        id: s.id,
        domain: 'suppliers',
        title: s.name,
        subtitle:
          [s.contactName, maskPhoneLast4(s.phone)].filter(Boolean).join(' · ') || 'Pemasok aktif',
        queryParam: s.name,
        score: scoreFieldMatch(query, tokens, s.name, s.contactName)
      })),
      limit
    ),
    promos: rankAndTrim(
      batch.promos.map((p) => ({
        id: p.id,
        domain: 'promos',
        title: p.name,
        subtitle: p.code,
        badge: p.isActive ? 'Aktif' : 'Nonaktif',
        queryParam: p.code || p.name,
        score: scoreFieldMatch(query, tokens, p.name, p.code) + (p.isActive ? 5 : 0)
      })),
      limit
    ),
    members: rankAndTrim(
      batch.members.map((m) => ({
        id: m.id,
        domain: 'members',
        title: m.name,
        subtitle: [m.jobTitle, m.employeeCode, m.email].filter(Boolean).join(' · '),
        queryParam: m.email,
        score: scoreFieldMatch(query, tokens, m.name, `${m.email} ${m.employeeCode ?? ''}`)
      })),
      limit
    ),
    cashflow: rankAndTrim(
      batch.cashflow.map((c) => ({
        id: c.id,
        domain: 'cashflow',
        title: c.description || c.category,
        subtitle: `${c.entryType === 'expense' ? 'Keluar' : 'Masuk'} · ${formatIdr(c.amountIdr)}`,
        queryParam: c.description || c.category,
        score: scoreFieldMatch(query, tokens, c.description ?? '', c.category)
      })),
      limit
    )
  }

  return INTENT_ORDER[intent]
    .map((domain) => ({ domain, label: DOMAIN_LABELS[domain], items: byDomain[domain] }))
    .filter((group) => group.items.length > 0)
}

export async function searchWorkspace(
  actor: AuthActor,
  input: GlobalSearchQueryInput,
  bindings: RuntimeBindings
): Promise<GlobalSearchResultDto> {
  const workspace = requireActiveWorkspace(actor)
  const query = sanitizeSearchText(input.q)
  const tokens = tokenizeSearchQuery(query)
  const intent = detectSearchIntent(query)

  if (tokens.length === 0) {
    return { query, intent, groups: [] }
  }

  const allowedDomains = DOMAIN_PERMISSIONS.filter((entry) =>
    hasPermission(workspace.effectivePermissions, entry.permission)
  ).map((entry) => entry.domain)

  if (allowedDomains.length === 0) {
    return { query, intent, groups: [] }
  }

  const phoneDigits = normalizePhoneSearchFragment(query)
  const batch = await runWorkspaceSearchBatch(requireDb(bindings), {
    workspaceId: workspace.workspaceId,
    patterns: buildTokenLikePatterns(query),
    phoneLikePattern: phoneDigits ? `%${escapeSqlLike(phoneDigits)}%` : null,
    domains: allowedDomains,
    candidateLimit: Math.min(input.limit * 2, 16)
  })

  return {
    query,
    intent,
    groups: mapBatchToGroups(batch, query, tokens, intent, input.limit)
  }
}
