import type { WorkspaceRole } from './enums'
import { hasPermission, SYSTEM_ROLE_SLUGS, type Permission } from './permissions'
import { sanitizeDashboardSubpathQuery } from './url-hygiene'

export const ROLE_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export const LEGACY_MODULE_SEGMENTS = [
  'pos',
  'kitchen',
  'dapur',
  'persetujuan',
  'produk',
  'keuangan',
  'pelanggan',
  'perkiraan',
  'pengaturan'
] as const

export const RESERVED_ROLE_SLUGS = ['admin', 'owner', 'pemilik', ...LEGACY_MODULE_SEGMENTS] as const

const RESERVED_ROLE_SLUG_SET = new Set<string>(RESERVED_ROLE_SLUGS)
const LEGACY_MODULE_SEGMENT_SET = new Set<string>(LEGACY_MODULE_SEGMENTS)

export const DASHBOARD_SUBPATHS = {
  ROOT: '',
  POS: '/kasir',
  KITCHEN: '/dapur',
  APPROVALS: '/persetujuan',
  APPROVAL_MESSAGES: '/persetujuan/pesan',
  APPROVAL_HISTORY: '/persetujuan/riwayat',
  SCREENING: '/persetujuan/pemeriksaan',
  PRODUCTS: '/produk',
  RAW_MATERIALS: '/produk/bahan',
  CATEGORIES: '/produk/kategori',
  MENU_OPTIONS: '/produk/pilihan',
  SUPPLIERS: '/produk/pemasok',
  PURCHASE_ORDERS: '/produk/pesanan',
  PROMOS: '/produk/promo',
  FINANCE: '/keuangan',
  SHIFTS: '/keuangan/shift',
  TRANSACTIONS: '/keuangan/transaksi',
  CUSTOMERS: '/pelanggan',
  PLANNING: '/perkiraan',
  CALENDAR: '/perkiraan/kalender',
  IMPORTS: '/perkiraan/impor',
  SETTINGS: '/pengaturan'
} as const

const LEGACY_SUBPATH_MAP: Record<string, string> = {
  '/pos': DASHBOARD_SUBPATHS.POS,
  '/kitchen': DASHBOARD_SUBPATHS.KITCHEN
}

const KNOWN_SUBPATH_SET = new Set<string>(Object.values(DASHBOARD_SUBPATHS))

export const LEGACY_DASHBOARD_PREFIXES = [
  '/pos',
  '/kitchen',
  '/kasir',
  '/dapur',
  '/persetujuan',
  '/produk',
  '/keuangan',
  '/pelanggan',
  '/perkiraan',
  '/pengaturan',
  '/admin'
] as const

export const ADMIN_SUBPATHS = {
  ROOT: '',
  MONITORING: '/pemantauan',
  WORKSPACES: '/toko',
  USERS: '/pengguna',
  AUDIT: '/aktivitas',
  SYSTEM: '/sistem',
  CONTROLS: '/kontrol',
  BROADCASTS: '/email',
  ACCOUNT: '/akun'
} as const

export const ROUTES = {
  HOME: '/',
  PRIVACY: '/kebijakan-privasi',
  TERMS: '/syarat-ketentuan',
  LOGIN: '/masuk',
  REGISTER: '/daftar',
  VERIFY_EMAIL: '/verifikasi-email',
  FORGOT_PASSWORD: '/lupa-kata-sandi',
  RESET_PASSWORD: '/atur-ulang-kata-sandi',
  CHANGE_PASSWORD: '/ganti-kata-sandi',
  ONBOARDING: '/persiapan',
  DASHBOARD: '/dasbor',
  ADMIN: '/dasbor/admin',
  ADMIN_MONITORING: `/dasbor/admin${ADMIN_SUBPATHS.MONITORING}`,
  ADMIN_WORKSPACES: `/dasbor/admin${ADMIN_SUBPATHS.WORKSPACES}`,
  ADMIN_USERS: `/dasbor/admin${ADMIN_SUBPATHS.USERS}`,
  ADMIN_AUDIT: `/dasbor/admin${ADMIN_SUBPATHS.AUDIT}`,
  ADMIN_SYSTEM: `/dasbor/admin${ADMIN_SUBPATHS.SYSTEM}`,
  ADMIN_CONTROLS: `/dasbor/admin${ADMIN_SUBPATHS.CONTROLS}`,
  ADMIN_BROADCASTS: `/dasbor/admin${ADMIN_SUBPATHS.BROADCASTS}`,
  ADMIN_ACCOUNT: `/dasbor/admin${ADMIN_SUBPATHS.ACCOUNT}`,
  OWNER: `/dasbor/${SYSTEM_ROLE_SLUGS.owner}`
} as const

export const LEGACY_ROUTE_REDIRECTS: Record<string, string> = {
  '/login': ROUTES.LOGIN,
  '/register': ROUTES.REGISTER,
  '/verify-email': ROUTES.VERIFY_EMAIL,
  '/forgot-password': ROUTES.FORGOT_PASSWORD,
  '/reset-password': ROUTES.RESET_PASSWORD,
  '/change-password': ROUTES.CHANGE_PASSWORD,
  '/onboarding': ROUTES.ONBOARDING
}

export function isReservedRoleSlug(slug: string): boolean {
  return RESERVED_ROLE_SLUG_SET.has(slug.trim().toLowerCase())
}

export function isLegacyModuleSegment(segment: string): boolean {
  return LEGACY_MODULE_SEGMENT_SET.has(segment.trim().toLowerCase())
}

export function isLegacyDashboardPath(pathname: string): boolean {
  return LEGACY_DASHBOARD_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  )
}

export function normalizeDashboardSubpath(subpath: string): string {
  const clean = subpath.length > 1 && subpath.endsWith('/') ? subpath.slice(0, -1) : subpath
  return LEGACY_SUBPATH_MAP[clean] ?? clean
}

const BACKOFFICE_PERMISSIONS: readonly Permission[] = [
  'forecast:read',
  'ai:read',
  'roles:read',
  'members:read',
  'cashflow:manage',
  'products:manage',
  'suppliers:read',
  'imports:manage',
  'audit:read',
  'trash:manage',
  'workspace:manage'
]

export function hasBackofficeAccess(permissions: readonly Permission[]): boolean {
  return BACKOFFICE_PERMISSIONS.some((perm) => hasPermission(permissions, perm))
}

export function resolveDefaultDashboardSubpath(permissions: readonly Permission[]): string {
  if (hasBackofficeAccess(permissions)) return DASHBOARD_SUBPATHS.ROOT
  if (hasPermission(permissions, 'pos:transact') || hasPermission(permissions, 'pos:shift')) {
    return DASHBOARD_SUBPATHS.POS
  }
  if (hasPermission(permissions, 'pos:kitchen')) {
    return DASHBOARD_SUBPATHS.KITCHEN
  }
  return DASHBOARD_SUBPATHS.ROOT
}

export function isOperationalSubpath(subpath: string): boolean {
  const normalized = normalizeDashboardSubpath(subpath)
  return normalized === DASHBOARD_SUBPATHS.POS || normalized === DASHBOARD_SUBPATHS.KITCHEN
}

export function resolveWorkspaceRoleSlug(
  workspace: { systemKey: WorkspaceRole | null; roleSlug: string } | null | undefined
): string | null {
  if (!workspace) return null
  if (workspace.systemKey) return SYSTEM_ROLE_SLUGS[workspace.systemKey]
  return workspace.roleSlug
}

export function buildDashboardPath(roleSlug: string, subpath: string = ''): string {
  const normalized = subpath === '/' ? '' : normalizeDashboardSubpath(subpath)
  return `${ROUTES.DASHBOARD}/${encodeURIComponent(roleSlug)}${normalized}`
}

export function buildDashboardEntryHref(target: string): string {
  return `${ROUTES.DASHBOARD}?${new URLSearchParams({ tujuan: target }).toString()}`
}

export function buildAdminPath(subpath: string = ''): string {
  const normalized = subpath === '/' ? '' : normalizeDashboardSubpath(subpath)
  return `${ROUTES.ADMIN}${normalized}`
}

export function parseDashboardPath(pathname: string): {
  isAdmin: boolean
  roleSlug: string | null
  subpath: string
} {
  const clean = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname
  for (const prefix of [ROUTES.ADMIN, '/dashboard/admin']) {
    if (clean === prefix || clean.startsWith(`${prefix}/`)) {
      const rest = clean.slice(prefix.length)
      return { isAdmin: true, roleSlug: null, subpath: normalizeDashboardSubpath(rest) }
    }
  }
  if (clean === ROUTES.DASHBOARD || clean === '/dashboard') {
    return { isAdmin: false, roleSlug: null, subpath: '' }
  }
  const match = /^\/(?:dasbor|dashboard)\/([^/]+)(\/.*)?$/.exec(clean)
  if (!match) return { isAdmin: false, roleSlug: null, subpath: '' }
  const first = decodeURIComponent(match[1])
  const rest = match[2] ?? ''
  if (isLegacyModuleSegment(first)) {
    return {
      isAdmin: false,
      roleSlug: null,
      subpath: normalizeDashboardSubpath(`/${first}${rest}`)
    }
  }
  return { isAdmin: false, roleSlug: first, subpath: normalizeDashboardSubpath(rest) }
}

export function resolveDashboardSubpath(raw: string | null | undefined): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) {
    return ''
  }
  try {
    const parsed = new URL(raw, 'https://nadi.invalid')
    if (parsed.origin !== 'https://nadi.invalid') return ''
    const clean = normalizeDashboardSubpath(parsed.pathname)
    if (!KNOWN_SUBPATH_SET.has(clean)) {
      return ''
    }
    const safeSearch = sanitizeDashboardSubpathQuery(clean, parsed.searchParams)
    const query = safeSearch.toString()
    return query ? `${clean}?${query}` : clean
  } catch {
    return ''
  }
}

export function buildDashboardRoutes(roleSlug: string | null) {
  const base = roleSlug ? buildDashboardPath(roleSlug) : ROUTES.DASHBOARD
  const at = (subpath: string) => (roleSlug ? buildDashboardPath(roleSlug, subpath) : base)
  const settings = at(DASHBOARD_SUBPATHS.SETTINGS)

  return {
    DASHBOARD: base,
    POS: at(DASHBOARD_SUBPATHS.POS),
    KITCHEN: at(DASHBOARD_SUBPATHS.KITCHEN),
    APPROVALS: at(DASHBOARD_SUBPATHS.APPROVALS),
    APPROVAL_MESSAGES: at(DASHBOARD_SUBPATHS.APPROVAL_MESSAGES),
    APPROVAL_HISTORY: at(DASHBOARD_SUBPATHS.APPROVAL_HISTORY),
    SCREENING: at(DASHBOARD_SUBPATHS.SCREENING),
    PRODUCTS: at(DASHBOARD_SUBPATHS.PRODUCTS),
    PRODUCTS_RAW: at(DASHBOARD_SUBPATHS.RAW_MATERIALS),
    CATEGORIES: at(DASHBOARD_SUBPATHS.CATEGORIES),
    MENU_OPTIONS: at(DASHBOARD_SUBPATHS.MENU_OPTIONS),
    SUPPLIERS: at(DASHBOARD_SUBPATHS.SUPPLIERS),
    PURCHASE_ORDERS: at(DASHBOARD_SUBPATHS.PURCHASE_ORDERS),
    PROMOS: at(DASHBOARD_SUBPATHS.PROMOS),
    FINANCE: at(DASHBOARD_SUBPATHS.FINANCE),
    SHIFTS: at(DASHBOARD_SUBPATHS.SHIFTS),
    TRANSACTIONS: at(DASHBOARD_SUBPATHS.TRANSACTIONS),
    CUSTOMERS: at(DASHBOARD_SUBPATHS.CUSTOMERS),
    PLANNING: at(DASHBOARD_SUBPATHS.PLANNING),
    CALENDAR: at(DASHBOARD_SUBPATHS.CALENDAR),
    IMPORTS: at(DASHBOARD_SUBPATHS.IMPORTS),
    SETTINGS: settings,
    TEAM: `${settings}?konteks=toko&bagian=karyawan`,
    ROLES: `${settings}?konteks=toko&bagian=jabatan`,
    SETTINGS_ACCOUNT: `${settings}?konteks=akun&bagian=profil`,
    SETTINGS_ACCOUNT_APPEARANCE: `${settings}?konteks=akun&bagian=tampilan`,
    SETTINGS_ACCOUNT_SECURITY: `${settings}?konteks=akun&bagian=kata-sandi`,
    SETTINGS_ACCOUNT_SESSIONS: `${settings}?konteks=akun&bagian=perangkat`,
    SETTINGS_ACCOUNT_NOTIFICATIONS: `${settings}?konteks=akun&bagian=notifikasi`,
    SETTINGS_ACCOUNT_WORKSPACES: `${settings}?konteks=akun&bagian=daftar-toko`,
    SETTINGS_ACCOUNT_ACCESS: `${settings}?konteks=akun&bagian=hak-akses`,
    SETTINGS_WORKSPACE: `${settings}?konteks=toko&bagian=profil`,
    SETTINGS_ASSISTANT: `${settings}?konteks=toko&bagian=asisten`,
    SETTINGS_AUDIT: `${settings}?konteks=toko&bagian=aktivitas`,
    SETTINGS_TRASH: `${settings}?konteks=toko&bagian=sampah`,
    SETTINGS_MEDIA: `${settings}?konteks=toko&bagian=media`,
    SETTINGS_DANGER: `${settings}?konteks=toko&bagian=hapus-toko`,
    ADMIN: ROUTES.ADMIN
  } as const
}

export { API_ROUTES } from './api-routes'
