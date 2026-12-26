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
import { buildDashboardPath, DASHBOARD_SUBPATHS } from '@/shared/routes'
import {
  normalizeSettingsContext,
  normalizeSettingsSection,
  type SettingsContextSlug
} from '@/shared/url-hygiene'

export type SettingsContext = SettingsContextSlug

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
  { context: 'akun', id: 'profil', label: 'Profil', icon: UserCircleIcon },
  { context: 'akun', id: 'tampilan', label: 'Tampilan', icon: PaletteIcon },
  { context: 'akun', id: 'kata-sandi', label: 'Kata Sandi', icon: KeyIcon },
  { context: 'akun', id: 'perangkat', label: 'Perangkat Aktif', icon: DevicesIcon },
  { context: 'akun', id: 'notifikasi', label: 'Notifikasi', icon: BellIcon },
  { context: 'akun', id: 'daftar-toko', label: 'Daftar Toko', icon: StorefrontIcon },
  { context: 'akun', id: 'hak-akses', label: 'Hak Akses', icon: ShieldCheckIcon },
  {
    context: 'toko',
    id: 'profil',
    label: 'Profil Toko',
    icon: StorefrontIcon,
    permission: 'workspace:read'
  },
  {
    context: 'toko',
    id: 'karyawan',
    label: 'Karyawan',
    icon: UsersThreeIcon,
    permission: 'members:read'
  },
  {
    context: 'toko',
    id: 'jabatan',
    label: 'Jabatan & Izin',
    icon: IdentificationBadgeIcon,
    permission: 'roles:read'
  },
  {
    context: 'toko',
    id: 'asisten',
    label: 'Aturan Asisten',
    icon: SlidersHorizontalIcon,
    permission: 'ai:read'
  },
  {
    context: 'toko',
    id: 'aktivitas',
    label: 'Catatan Aktivitas',
    icon: ClockCounterClockwiseIcon,
    permission: 'audit:read'
  },
  {
    context: 'toko',
    id: 'media',
    label: 'Galeri Media',
    icon: ImagesIcon,
    permission: 'media:read'
  },
  {
    context: 'toko',
    id: 'sampah',
    label: 'Tempat Sampah',
    icon: TrashIcon,
    permission: 'trash:manage'
  },
  {
    context: 'toko',
    id: 'hapus-toko',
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

export function buildSettingsHref(
  section: Pick<SettingsSection, 'context' | 'id'>,
  roleSlug?: string | null
): string {
  const base = roleSlug
    ? buildDashboardPath(roleSlug, DASHBOARD_SUBPATHS.SETTINGS)
    : DASHBOARD_SUBPATHS.SETTINGS
  return `${base}?konteks=${section.context}&bagian=${section.id}`
}

export function resolveSettingsLocation(
  params: { context: string | null; section: string | null },
  permissions: readonly Permission[]
): SettingsLocation {
  const normalizedContext = normalizeSettingsContext(params.context)
  const normalizedSection = normalizeSettingsSection(params.section)
  const context: SettingsContext = normalizedContext
    ? normalizedContext
    : hasPermission(permissions, 'workspace:read')
      ? 'toko'
      : 'akun'
  const inContext: SettingsSection[] = SETTINGS_SECTIONS.filter((item) => item.context === context)
  const requested = normalizedContext
    ? inContext.find((item) => item.id === normalizedSection)
    : undefined
  const section = requested ?? listSettingsSections(context, permissions)[0] ?? inContext[0]
  return {
    context,
    section,
    key: `${context}:${section.id}` as SettingsSectionKey,
    allowed: isAllowed(section, permissions)
  }
}
