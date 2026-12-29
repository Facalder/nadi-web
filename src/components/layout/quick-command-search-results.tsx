'use client'

import {
  ClockCounterClockwiseIcon,
  PackageIcon,
  ReceiptIcon,
  ShieldCheckIcon,
  StorefrontIcon,
  TagIcon,
  TruckIcon,
  UserIcon,
  UsersIcon,
  WalletIcon
} from '@phosphor-icons/react'
import { Badge } from '@/components/ui/badge'
import { CommandGroup, CommandItem, CommandSeparator } from '@/components/ui/command'
import type {
  AdminSearchResult,
  GlobalSearchDomain,
  GlobalSearchGroup,
  GlobalSearchHit
} from '@/features/search'
import { WORKSPACE_STATUS_LABELS } from '@/shared/format'
import { buildDashboardRoutes, ROUTES } from '@/shared/routes'
import { splitHighlightSegments } from '@/shared/search-query'

type DashboardRoutes = ReturnType<typeof buildDashboardRoutes>

export function HighlightedText({ text, query }: { text: string; query: string }) {
  const segments = splitHighlightSegments(text, query)
  return (
    <>
      {segments.map((segment, index) =>
        segment.match ? (
          <mark
            key={`${index}-${segment.text}`}
            className="rounded-xs bg-primary/15 px-0.5 font-semibold text-foreground dark:bg-primary/25"
          >
            {segment.text}
          </mark>
        ) : (
          <span key={`${index}-${segment.text}`}>{segment.text}</span>
        )
      )}
    </>
  )
}

function DomainIcon({ domain }: { domain: GlobalSearchDomain }) {
  if (domain === 'products') return <PackageIcon weight="duotone" aria-hidden="true" />
  if (domain === 'customers') return <UsersIcon weight="duotone" aria-hidden="true" />
  if (domain === 'transactions') return <ReceiptIcon weight="duotone" aria-hidden="true" />
  if (domain === 'suppliers') return <TruckIcon weight="duotone" aria-hidden="true" />
  if (domain === 'promos') return <TagIcon weight="duotone" aria-hidden="true" />
  if (domain === 'members') return <UserIcon weight="duotone" aria-hidden="true" />
  return <WalletIcon weight="duotone" aria-hidden="true" />
}

function resolveHitHref(hit: GlobalSearchHit, routes: DashboardRoutes): string {
  const encoded = encodeURIComponent(hit.queryParam)
  const appendQuery = (base: string) =>
    base.includes('?') ? `${base}&q=${encoded}` : `${base}?q=${encoded}`
  if (hit.domain === 'products') return appendQuery(routes.PRODUCTS)
  if (hit.domain === 'customers') return appendQuery(routes.CUSTOMERS)
  if (hit.domain === 'transactions') return appendQuery(routes.TRANSACTIONS)
  if (hit.domain === 'suppliers') return appendQuery(routes.SUPPLIERS)
  if (hit.domain === 'promos') return appendQuery(routes.PROMOS)
  if (hit.domain === 'members') return appendQuery(routes.TEAM)
  return appendQuery(routes.FINANCE)
}

export function WorkspaceSearchGroups({
  query,
  groups,
  routes,
  onNavigate
}: {
  query: string
  groups: readonly GlobalSearchGroup[]
  routes: DashboardRoutes
  onNavigate: (href: string) => void
}) {
  if (groups.length === 0) return null
  return (
    <>
      {groups.map((group) => (
        <CommandGroup key={group.domain} heading={group.label}>
          {group.items.map((hit) => (
            <CommandItem
              key={`${hit.domain}-${hit.id}`}
              value={`${hit.domain}-${hit.id}-${hit.title}`}
              onSelect={() => onNavigate(resolveHitHref(hit, routes))}
              className="items-start py-2"
            >
              <DomainIcon domain={hit.domain} />
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="truncate font-medium text-foreground">
                  <HighlightedText text={hit.title} query={query} />
                </span>
                <span className="truncate text-xs text-muted-foreground">
                  <HighlightedText text={hit.subtitle} query={query} />
                </span>
              </div>
              {hit.badge && (
                <Badge variant="secondary" className="ml-auto shrink-0">
                  {hit.badge}
                </Badge>
              )}
            </CommandItem>
          ))}
        </CommandGroup>
      ))}
      <CommandSeparator />
    </>
  )
}

export function AdminSearchGroups({
  query,
  data,
  onNavigate
}: {
  query: string
  data: AdminSearchResult | undefined
  onNavigate: (href: string) => void
}) {
  if (!data || (data.workspaces.length === 0 && data.users.length === 0)) return null
  return (
    <>
      {data.workspaces.length > 0 && (
        <CommandGroup heading="Toko di platform">
          {data.workspaces.map((ws) => (
            <CommandItem
              key={`admin-ws-${ws.id}`}
              value={`admin-ws-${ws.id}-${ws.name}`}
              onSelect={() =>
                onNavigate(`${ROUTES.ADMIN_WORKSPACES}?q=${encodeURIComponent(ws.slug)}`)
              }
              className="items-start py-2"
            >
              <StorefrontIcon weight="duotone" aria-hidden="true" />
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="truncate font-medium text-foreground">
                  <HighlightedText text={ws.name} query={query} />
                </span>
                <span className="truncate text-xs text-muted-foreground">
                  <HighlightedText text={`${ws.slug} · ${ws.ownerEmail}`} query={query} />
                </span>
              </div>
              <Badge
                variant={ws.status === 'suspended' ? 'destructive' : 'secondary'}
                className="ml-auto shrink-0"
              >
                {WORKSPACE_STATUS_LABELS[ws.status]}
              </Badge>
            </CommandItem>
          ))}
        </CommandGroup>
      )}
      {data.users.length > 0 && (
        <CommandGroup heading="Pengguna platform">
          {data.users.map((u) => (
            <CommandItem
              key={`admin-user-${u.id}`}
              value={`admin-user-${u.id}-${u.email}`}
              onSelect={() => onNavigate(`${ROUTES.ADMIN_USERS}?q=${encodeURIComponent(u.email)}`)}
              className="items-start py-2"
            >
              <ShieldCheckIcon weight="duotone" aria-hidden="true" />
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="truncate font-medium text-foreground">
                  <HighlightedText text={u.name} query={query} />
                </span>
                <span className="truncate text-xs text-muted-foreground">
                  <HighlightedText text={u.email} query={query} />
                </span>
              </div>
            </CommandItem>
          ))}
        </CommandGroup>
      )}
      <CommandSeparator />
    </>
  )
}

export function RecentSearchGroup({
  items,
  onPick
}: {
  items: readonly string[]
  onPick: (value: string) => void
}) {
  if (items.length === 0) return null
  return (
    <>
      <CommandGroup heading="Pencarian terakhir">
        {items.map((term) => (
          <CommandItem key={term} value={`recent-${term}`} onSelect={() => onPick(term)}>
            <ClockCounterClockwiseIcon weight="duotone" aria-hidden="true" />
            <span className="truncate">{term}</span>
          </CommandItem>
        ))}
      </CommandGroup>
      <CommandSeparator />
    </>
  )
}
