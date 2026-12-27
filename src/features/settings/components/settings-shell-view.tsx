'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import type { ComponentType } from 'react'
import { useDashboardRoleSlug } from '@/components/layout/dashboard-route-context'
import { PageHeader } from '@/components/layout/page-header'
import { AccessDeniedState, DataLoadingState } from '@/components/layout/state-views'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAuthMeQuery } from '@/features/auth'
import { MediaGalleryView } from '@/features/media'
import { MembersView, RolesView } from '@/features/team'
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
  'akun:profil': AccountProfileSection,
  'akun:tampilan': AccountAppearanceSection,
  'akun:kata-sandi': AccountSecuritySection,
  'akun:perangkat': AccountSessionsSection,
  'akun:notifikasi': AccountNotificationsSection,
  'akun:daftar-toko': AccountWorkspacesSection,
  'akun:hak-akses': AccountAccessSection,
  'toko:profil': WorkspaceProfileSection,
  'toko:karyawan': MembersView,
  'toko:jabatan': RolesView,
  'toko:asisten': AssistantSettingsView,
  'toko:aktivitas': AuditLogsView,
  'toko:media': MediaGalleryView,
  'toko:sampah': TrashView,
  'toko:hapus-toko': WorkspaceDangerSection
}

const CONTEXT_OPTIONS: ReadonlyArray<{ context: SettingsContext; label: string }> = [
  { context: 'akun', label: 'Akun Saya' },
  { context: 'toko', label: 'Toko' }
]

function SettingsContextSwitch({
  active,
  firstSections,
  roleSlug
}: {
  active: SettingsContext
  firstSections: Record<SettingsContext, SettingsSection | undefined>
  roleSlug: string | null
}) {
  return (
    <nav aria-label="Pilih pengaturan akun atau toko">
      <Tabs value={active}>
        <TabsList className="w-full">
          {CONTEXT_OPTIONS.map((option) => {
            const target = firstSections[option.context]
            if (!target) return null
            const selected = option.context === active
            return (
              <TabsTrigger
                key={option.context}
                value={option.context}
                nativeButton={false}
                render={
                  <Link
                    href={buildSettingsHref(target, roleSlug)}
                    scroll={false}
                    aria-current={selected ? 'true' : undefined}
                  />
                }
              >
                {option.label}
              </TabsTrigger>
            )
          })}
        </TabsList>
      </Tabs>
    </nav>
  )
}

function SettingsSectionNav({
  sections,
  activeHref,
  roleSlug
}: {
  sections: readonly SettingsSection[]
  activeHref: string
  roleSlug: string | null
}) {
  return (
    <nav aria-label="Bagian pengaturan" className="min-w-0">
      <ul className="grid grid-cols-2 gap-1 @2xl/shell:grid-cols-4 @4xl/shell:grid-cols-1">
        {sections.map((section) => {
          const Icon = section.icon
          const href = buildSettingsHref(section, roleSlug)
          const active = href === activeHref
          return (
            <li key={section.id} className="min-w-0">
              <Button
                variant={active ? 'secondary' : 'ghost'}
                nativeButton={false}
                className="w-full justify-start gap-2.5 px-3"
                render={
                  <Link href={href} scroll={false} aria-current={active ? 'page' : undefined} />
                }
              >
                <Icon
                  weight={active ? 'duotone' : 'regular'}
                  data-icon="inline-start"
                  aria-hidden="true"
                />
                <span className="truncate">{section.label}</span>
              </Button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

export function SettingsShellView() {
  const searchParams = useSearchParams()
  const roleSlug = useDashboardRoleSlug()
  const meQuery = useAuthMeQuery(true)

  if (meQuery.isPending) return <DataLoadingState rows={4} />

  const workspace = meQuery.data?.activeWorkspace ?? null
  const permissions = workspace?.effectivePermissions ?? []
  const location = resolveSettingsLocation(
    {
      context: searchParams.get('konteks') ?? searchParams.get('context'),
      section: searchParams.get('bagian') ?? searchParams.get('section')
    },
    permissions
  )
  const sections = {
    akun: listSettingsSections('akun', permissions),
    toko: listSettingsSections('toko', permissions)
  }
  const ActiveView = SECTION_VIEWS[location.key]

  return (
    <div className="@container/shell flex min-w-0 flex-col gap-6">
      <PageHeader
        title="Pengaturan"
        description={
          location.context === 'akun'
            ? 'Profil, keamanan, dan pilihan pribadimu sebagai pengguna.'
            : `Pengaturan untuk ${workspace?.workspaceName ?? 'toko aktif'} dan seluruh karyawannya.`
        }
      />
      <div className="grid min-w-0 grid-cols-1 gap-6 @4xl/shell:grid-cols-[14rem_minmax(0,1fr)] @4xl/shell:gap-10">
        <div className="flex min-w-0 flex-col gap-3 @4xl/shell:sticky @4xl/shell:top-20 @4xl/shell:self-start">
          {sections.toko.length > 0 && (
            <SettingsContextSwitch
              active={location.context}
              roleSlug={roleSlug}
              firstSections={{ akun: sections.akun[0], toko: sections.toko[0] }}
            />
          )}
          <SettingsSectionNav
            sections={sections[location.context]}
            roleSlug={roleSlug}
            activeHref={buildSettingsHref(location.section, roleSlug)}
          />
        </div>
        <div className="@container/settings flex min-w-0 flex-col gap-8">
          {location.allowed ? <ActiveView key={location.key} /> : <AccessDeniedState />}
        </div>
      </div>
    </div>
  )
}
