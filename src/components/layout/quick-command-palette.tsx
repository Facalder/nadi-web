'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { PackageIcon, XIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { ADMIN_NAV_GROUPS, ADMIN_PINNED_NAV_GROUP } from '@/components/layout/admin-nav'
import {
  canAccessPermissions,
  DASHBOARD_NAV_GROUPS,
  PINNED_NAV_GROUP,
  resolveNavItemHref,
  type DashboardNavItem
} from '@/components/layout/dashboard-nav'
import { useQuickActions } from '@/components/layout/quick-action-context'
import { DataEmptyState } from '@/components/layout/state-views'
import { buildQuickEntries, type CommandEntry } from '@/components/layout/quick-command-entries'
import {
  AdminSearchGroups,
  HighlightedText,
  RecentSearchGroup,
  WorkspaceSearchGroups
} from '@/components/layout/quick-command-search-results'
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut
} from '@/components/ui/command'
import { Kbd } from '@/components/ui/kbd'
import { Spinner } from '@/components/ui/spinner'
import { useAdminSearchQuery, useRecentSearches, useWorkspaceSearchQuery } from '@/features/search'
import { useDebouncedValue } from '@/hooks/use-table-state'
import type { Permission } from '@/shared/permissions'
import { buildDashboardRoutes } from '@/shared/routes'
import { matchesSmartLocalText } from '@/shared/search-query'

type QuickCommandPaletteProps = {
  workspaceId?: string
  roleSlug: string | null
  permissions: readonly Permission[]
  isSuperAdmin: boolean
  hasOpenShift?: boolean | null
  pendingApprovalsCount?: number
  onToggleChat?: () => void
  onTriggerScan?: () => void
}

type ResolvedNavEntry = DashboardNavItem & { groupLabel: string; resolvedHref: string }

function LocalCommandGroups({
  query,
  quickEntries,
  navItems,
  onNavigate
}: {
  query: string
  quickEntries: readonly CommandEntry[]
  navItems: readonly ResolvedNavEntry[]
  onNavigate: (href: string) => void
}) {
  return (
    <>
      {quickEntries.length > 0 && (
        <CommandGroup heading="Aksi cepat">
          {quickEntries.map((entry) => {
            const Icon = entry.icon
            return (
              <CommandItem key={entry.value} value={entry.value} onSelect={entry.onSelect}>
                <Icon weight="duotone" aria-hidden="true" />
                <span>
                  <HighlightedText text={entry.label} query={query} />
                </span>
                {entry.shortcut && (
                  <CommandShortcut>
                    <Kbd>{entry.shortcut}</Kbd>
                  </CommandShortcut>
                )}
              </CommandItem>
            )
          })}
        </CommandGroup>
      )}
      {navItems.length > 0 && (
        <>
          {quickEntries.length > 0 && <CommandSeparator />}
          <CommandGroup heading="Pindah halaman">
            {navItems.map((item) => {
              const Icon = item.icon ?? PackageIcon
              return (
                <CommandItem
                  key={item.resolvedHref}
                  value={`${item.label} ${item.groupLabel}`}
                  onSelect={() => onNavigate(item.resolvedHref)}
                >
                  <Icon weight="duotone" aria-hidden="true" />
                  <span className="truncate">
                    <HighlightedText text={item.label} query={query} />
                  </span>
                  <CommandShortcut>{item.groupLabel}</CommandShortcut>
                </CommandItem>
              )
            })}
          </CommandGroup>
        </>
      )}
    </>
  )
}

function CommandSearchBar({
  search,
  placeholder,
  isSearching,
  onChange
}: {
  search: string
  placeholder: string
  isSearching: boolean
  onChange: (value: string) => void
}) {
  return (
    <div className="relative">
      <CommandInput
        name="quick-command-search"
        autoComplete="off"
        value={search}
        onValueChange={onChange}
        placeholder={placeholder}
        className="pr-10"
      />
      {isSearching ? (
        <Spinner
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-muted-foreground"
        />
      ) : (
        search.length > 0 && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Hapus teks pencarian"
            onClick={() => onChange('')}
            className="absolute top-1/2 right-1.5 -translate-y-1/2"
          >
            <XIcon aria-hidden="true" />
          </Button>
        )
      )}
    </div>
  )
}

function CommandPaletteFooter() {
  return (
    <div className="hidden items-center justify-between gap-3 border-t border-border bg-[var(--surface-footer)] px-3.5 py-2 text-xs text-muted-foreground sm:flex">
      <div className="flex items-center gap-3">
        <span className="inline-flex items-center gap-1">
          <Kbd>↑</Kbd>
          <Kbd>↓</Kbd>
          <span>Pilih</span>
        </span>
        <span className="inline-flex items-center gap-1">
          <Kbd>Enter</Kbd>
          <span>Buka</span>
        </span>
        <span className="inline-flex items-center gap-1">
          <Kbd>Esc</Kbd>
          <span>Tutup</span>
        </span>
      </div>
      <span>Ketik minimal 2 huruf untuk cari data</span>
    </div>
  )
}

export function QuickCommandPalette({
  workspaceId,
  roleSlug,
  permissions,
  isSuperAdmin,
  hasOpenShift,
  pendingApprovalsCount,
  onToggleChat,
  onTriggerScan
}: QuickCommandPaletteProps) {
  const router = useRouter()
  const { commandOpen, setCommandOpen, openQuickAction } = useQuickActions()
  const [search, setSearch] = useState('')
  const debounced = useDebouncedValue(search, 200)
  const routes = buildDashboardRoutes(roleSlug)
  const recent = useRecentSearches(workspaceId ?? (isSuperAdmin ? 'admin' : 'global'))

  const wsSearch = useWorkspaceSearchQuery(workspaceId, debounced, commandOpen)
  const adminSearch = useAdminSearchQuery(debounced, commandOpen && isSuperAdmin)

  const trimmed = search.trim()
  const isSearching =
    trimmed.length >= 2 && (wsSearch.isFetching || (isSuperAdmin && adminSearch.isFetching))

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) setSearch('')
    setCommandOpen(nextOpen)
  }

  function handleNavigate(href: string) {
    if (trimmed.length >= 2) recent.pushRecent(trimmed)
    setCommandOpen(false)
    setSearch('')
    router.push(href)
  }

  const quickEntries = buildQuickEntries({
    permissions,
    hasOpenShift,
    pendingApprovalsCount,
    onToggleChat,
    onTriggerScan,
    onClose: () => handleOpenChange(false),
    openQuickAction
  }).filter((entry) => matchesSmartLocalText(`${entry.label} ${entry.value}`, trimmed))

  const navItems: ResolvedNavEntry[] = [
    ...DASHBOARD_NAV_GROUPS,
    ...ADMIN_NAV_GROUPS,
    ADMIN_PINNED_NAV_GROUP,
    PINNED_NAV_GROUP
  ]
    .flatMap((group) => group.items.map((item) => ({ ...item, groupLabel: group.label })))
    .filter(
      (item) =>
        (!item.requireSuperAdmin || isSuperAdmin) &&
        canAccessPermissions(permissions, item.anyPermissions)
    )
    .map((item) => ({ ...item, resolvedHref: resolveNavItemHref(item, roleSlug) }))
    .filter((item): item is ResolvedNavEntry => Boolean(item.resolvedHref))
    .filter((item) => matchesSmartLocalText(`${item.label} ${item.groupLabel}`, trimmed))

  const wsGroups = trimmed.length >= 2 ? (wsSearch.data?.groups ?? []) : []
  const adminData = trimmed.length >= 2 && isSuperAdmin ? adminSearch.data : undefined
  const placeholder =
    isSuperAdmin && !workspaceId
      ? 'Cari toko, email pemilik, atau halaman…'
      : 'Cari menu, pelanggan, struk, aksi, atau halaman…'

  return (
    <CommandDialog
      open={commandOpen}
      onOpenChange={handleOpenChange}
      title="Pencarian dan Aksi Cepat"
      description="Cari data toko, aksi cepat, atau halaman yang ingin dibuka."
    >
      <Command shouldFilter={false}>
        <CommandSearchBar
          search={search}
          placeholder={placeholder}
          isSearching={isSearching}
          onChange={setSearch}
        />
        <CommandList>
          <CommandEmpty className="p-3">
            {isSearching ? (
              'Mencari data…'
            ) : (
              <DataEmptyState
                title="Tidak ada hasil yang cocok"
                description="Tidak ada data, aksi, atau halaman yang cocok."
                className="py-8"
              />
            )}
          </CommandEmpty>
          {trimmed.length === 0 && <RecentSearchGroup items={recent.items} onPick={setSearch} />}
          <WorkspaceSearchGroups
            query={trimmed}
            groups={wsGroups}
            routes={routes}
            onNavigate={handleNavigate}
          />
          <AdminSearchGroups query={trimmed} data={adminData} onNavigate={handleNavigate} />
          <LocalCommandGroups
            query={trimmed}
            quickEntries={quickEntries}
            navItems={navItems}
            onNavigate={handleNavigate}
          />
        </CommandList>
        <CommandPaletteFooter />
      </Command>
    </CommandDialog>
  )
}
