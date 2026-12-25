'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import type { ComponentType } from 'react'
import { PageHeader } from '@/components/layout/page-header'
import { AccessDeniedState, DataLoadingState } from '@/components/layout/state-views'
import { tabsListVariants, tabsTriggerVariants } from '@/components/ui/tabs'
import { useAuthMeQuery } from '@/features/auth'
import { MediaGalleryView } from '@/features/media'
import { MembersView, RolesView } from '@/features/team'
import { cn } from 'cn'
import { AccountAppearanceSection } from './account-appearance-section'
import { AccountNotificationsSection } from './account-notifications-section'
import { AccountSecuritySection } from './account-password-card'
import { AccountProfileSection } from './account-profile-section'
import { AccountAccessSection } from './account-access-section'
import { AccountSessionsSection } from './account-sessions-card'
import { AccountWorkspacesSection } from './account-workspaces-section'
import { AssistantSettingsView } from './assistant-settings-view'
import { AuditLogsView } from './audit-logs-view'
import {
  buildSettingsHref,
  listSettingsSections,
  resolveSettingsLocation,
  type SettingsContext,
  type SettingsSection,
  type SettingsSectionKey
} from './settings-sections'
import { TrashView } from './trash-view'
import { WorkspaceDangerSection } from './workspace-danger-section'
import { WorkspaceProfileSection } from './workspace-profile-section'

const SECTION_VIEWS: Record<SettingsSectionKey, ComponentType> = {
  'account:profile': AccountProfileSection,
  'account:appearance': AccountAppearanceSection,
  'account:security': AccountSecuritySection,
  'account:sessions': AccountSessionsSection,
  'account:notifications': AccountNotificationsSection,
  'account:workspaces': AccountWorkspacesSection,
  'account:access': AccountAccessSection,
  'workspace:profile': WorkspaceProfileSection,
  'workspace:members': MembersView,
  'workspace:roles': RolesView,
  'workspace:assistant': AssistantSettingsView,
  'workspace:audit': AuditLogsView,
  'workspace:media': MediaGalleryView,
  'workspace:trash': TrashView,
  'workspace:danger': WorkspaceDangerSection
}

const CONTEXT_OPTIONS: ReadonlyArray<{ context: SettingsContext; label: string }> = [
  { context: 'account', label: 'Akun Saya' },
  { context: 'workspace', label: 'Toko' }
]

function SettingsContextSwitch({
  active,
  firstSections
}: {
  active: SettingsContext
  firstSections: Record<SettingsContext, SettingsSection | undefined>
}) {
  return (
    <nav aria-label="Pilih pengaturan akun atau toko">
      <div
        data-slot="tabs-list"
        data-variant="default"
        className={cn(tabsListVariants({ variant: 'default' }), 'w-full')}
      >
        {CONTEXT_OPTIONS.map((option) => {
          const target = firstSections[option.context]
          if (!target) return null
          const selected = option.context === active
          return (
            <Link
              key={option.context}
              href={buildSettingsHref(target)}
              scroll={false}
              data-slot="tabs-trigger"
              data-active={selected ? '' : undefined}
              aria-current={selected ? 'true' : undefined}
              className={cn(
                tabsTriggerVariants(),
                selected &&
                  'border-border/80 bg-background shadow-[0_1px_2px_rgb(0_0_0/0.05)] dark:border-white/[0.08] dark:bg-white/[0.09] dark:shadow-none'
              )}
            >
              {option.label}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}

function SettingsSectionNav({
  sections,
  activeHref
}: {
  sections: readonly SettingsSection[]
  activeHref: string
}) {
  return (
    <nav aria-label="Bagian pengaturan" className="min-w-0">
      <ul className="grid grid-cols-2 gap-1 @2xl/shell:grid-cols-4 @4xl/shell:grid-cols-1">
        {sections.map((section) => {
          const Icon = section.icon
          const href = buildSettingsHref(section)
          const active = href === activeHref
          return (
            <li key={section.id} className="min-w-0">
              <Link
                href={href}
                scroll={false}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex min-h-9 items-center gap-2.5 rounded-lg px-3 py-1.5 text-sm transition-colors duration-150 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none active:bg-muted active:duration-75',
                  active
                    ? 'bg-muted font-medium text-foreground shadow-[inset_0_0_0_1px_var(--border)]'
                    : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'
                )}
              >
                <Icon
                  weight={active ? 'duotone' : 'regular'}
                  className="size-4 shrink-0"
                  aria-hidden="true"
                />
                {section.label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

export function SettingsShellView() {
  const searchParams = useSearchParams()
  const meQuery = useAuthMeQuery(true)

  if (meQuery.isPending) return <DataLoadingState rows={4} />

  const workspace = meQuery.data?.activeWorkspace ?? null
  const permissions = workspace?.effectivePermissions ?? []
  const location = resolveSettingsLocation(
    { context: searchParams.get('context'), section: searchParams.get('section') },
    permissions
  )
  const sections = {
    account: listSettingsSections('account', permissions),
    workspace: listSettingsSections('workspace', permissions)
  }
  const ActiveView = SECTION_VIEWS[location.key]

  return (
    <div className="@container/shell flex min-w-0 flex-col gap-6">
      <PageHeader
        title="Pengaturan"
        description={
          location.context === 'account'
            ? 'Profil, keamanan, dan pilihan pribadimu sebagai pengguna.'
            : `Pengaturan untuk ${workspace?.workspaceName ?? 'toko aktif'} dan seluruh karyawannya.`
        }
      />
      <div className="grid min-w-0 grid-cols-1 gap-6 @4xl/shell:grid-cols-[14rem_minmax(0,1fr)] @4xl/shell:gap-10">
        <div className="flex min-w-0 flex-col gap-3 @4xl/shell:sticky @4xl/shell:top-20 @4xl/shell:self-start">
          {sections.workspace.length > 0 && (
            <SettingsContextSwitch
              active={location.context}
              firstSections={{ account: sections.account[0], workspace: sections.workspace[0] }}
            />
          )}
          <SettingsSectionNav
            sections={sections[location.context]}
            activeHref={buildSettingsHref(location.section)}
          />
        </div>
        <div className="@container/settings flex min-w-0 flex-col gap-8">
          {location.allowed ? <ActiveView key={location.key} /> : <AccessDeniedState />}
        </div>
      </div>
    </div>
  )
}
