import type { ComponentType } from 'react'
import {
  BellIcon,
  ClockCounterClockwiseIcon,
  DevicesIcon,
  IdentificationBadgeIcon,
  ImagesIcon,
  KeyIcon,
  PaletteIcon,
  ShieldCheckIcon,
  SlidersHorizontalIcon,
  StorefrontIcon,
  TrashIcon,
  UserCircleIcon,
  UsersThreeIcon,
  WarningOctagonIcon
} from '@phosphor-icons/react'
import { hasPermission, type Permission } from '@/shared/permissions'
import { ROUTES } from '@/shared/routes'

export type SettingsContext = 'account' | 'workspace'

export type SettingsSection = {
  context: SettingsContext
  id: string
  label: string
  icon: ComponentType<{
    weight?: 'duotone' | 'regular'
    className?: string
    'aria-hidden'?: boolean | 'true' | 'false'
  }>
  permission?: Permission
}

export const SETTINGS_SECTIONS = [
  { context: 'account', id: 'profile', label: 'Profil', icon: UserCircleIcon },
  { context: 'account', id: 'appearance', label: 'Tampilan', icon: PaletteIcon },
  { context: 'account', id: 'security', label: 'Kata Sandi', icon: KeyIcon },
  { context: 'account', id: 'sessions', label: 'Perangkat Aktif', icon: DevicesIcon },
  { context: 'account', id: 'notifications', label: 'Notifikasi', icon: BellIcon },
  { context: 'account', id: 'workspaces', label: 'Daftar Toko', icon: StorefrontIcon },
  { context: 'account', id: 'access', label: 'Hak Akses', icon: ShieldCheckIcon },
  {
    context: 'workspace',
    id: 'profile',
    label: 'Profil Toko',
    icon: StorefrontIcon,
    permission: 'workspace:read'
  },
  {
    context: 'workspace',
    id: 'members',
    label: 'Karyawan',
    icon: UsersThreeIcon,
    permission: 'members:read'
  },
  {
    context: 'workspace',
    id: 'roles',
    label: 'Jabatan & Izin',
    icon: IdentificationBadgeIcon,
    permission: 'roles:read'
  },
  {
    context: 'workspace',
    id: 'assistant',
    label: 'Aturan Asisten',
    icon: SlidersHorizontalIcon,
    permission: 'ai:read'
  },
  {
    context: 'workspace',
    id: 'audit',
    label: 'Catatan Aktivitas',
    icon: ClockCounterClockwiseIcon,
    permission: 'audit:read'
  },
  {
    context: 'workspace',
    id: 'media',
    label: 'Galeri Media',
    icon: ImagesIcon,
    permission: 'media:read'
  },
  {
    context: 'workspace',
    id: 'trash',
    label: 'Tempat Sampah',
    icon: TrashIcon,
    permission: 'trash:manage'
  },
  {
    context: 'workspace',
    id: 'danger',
    label: 'Hapus Toko',
    icon: WarningOctagonIcon,
    permission: 'workspace:manage'
  }
] as const satisfies readonly SettingsSection[]

type RegisteredSection = (typeof SETTINGS_SECTIONS)[number]
export type SettingsSectionKey = {
  [C in SettingsContext]: `${C}:${Extract<RegisteredSection, { context: C }>['id']}`
}[SettingsContext]

export type SettingsLocation = {
  context: SettingsContext
  section: SettingsSection
  key: SettingsSectionKey
  allowed: boolean
}

function isAllowed(section: SettingsSection, permissions: readonly Permission[]): boolean {
  return !section.permission || hasPermission(permissions, section.permission)
}

export function listSettingsSections(
  context: SettingsContext,
  permissions: readonly Permission[]
): SettingsSection[] {
  return SETTINGS_SECTIONS.filter(
    (section) => section.context === context && isAllowed(section, permissions)
  )
}

export function buildSettingsHref(section: Pick<SettingsSection, 'context' | 'id'>): string {
  return `${ROUTES.SETTINGS}?context=${section.context}&section=${section.id}`
}

export function resolveSettingsLocation(
  params: { context: string | null; section: string | null },
  permissions: readonly Permission[]
): SettingsLocation {
  const hasContext = params.context === 'account' || params.context === 'workspace'
  const context: SettingsContext = hasContext
    ? (params.context as SettingsContext)
    : hasPermission(permissions, 'workspace:read')
      ? 'workspace'
      : 'account'
  const inContext: SettingsSection[] = SETTINGS_SECTIONS.filter((item) => item.context === context)
  const requested = hasContext ? inContext.find((item) => item.id === params.section) : undefined
  const section = requested ?? listSettingsSections(context, permissions)[0] ?? inContext[0]
  return {
    context,
    section,
    key: `${context}:${section.id}` as SettingsSectionKey,
    allowed: isAllowed(section, permissions)
  }
}
