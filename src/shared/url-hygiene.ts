import {
  AUDIT_EVENT_CATEGORIES,
  BUSINESS_TYPES,
  CASHFLOW_CATEGORIES,
  CASHFLOW_SUMMARY_PERIODS,
  POS_PAYMENT_METHODS,
  WORKSPACE_STATUSES
} from './enums'
import { INSIGHT_PRESET_DAYS } from './insight-filters'
import {
  ADMIN_USER_FILTERS,
  INCIDENT_SCOPES,
  INCIDENT_SEVERITIES,
  INCIDENT_VIEW_FILTERS
} from './monitoring-schemas'
import { ADMIN_STUCK_FILTERS } from './platform-schemas'

export const SETTINGS_CONTEXT_MAP = {
  akun: 'akun',
  account: 'akun',
  toko: 'toko',
  workspace: 'toko'
} as const

export type SettingsContextSlug = 'akun' | 'toko'

export const SETTINGS_SECTION_MAP = {
  profil: 'profil',
  profile: 'profil',
  tampilan: 'tampilan',
  appearance: 'tampilan',
  'kata-sandi': 'kata-sandi',
  security: 'kata-sandi',
  perangkat: 'perangkat',
  sessions: 'perangkat',
  notifikasi: 'notifikasi',
  notifications: 'notifikasi',
  'daftar-toko': 'daftar-toko',
  workspaces: 'daftar-toko',
  'hak-akses': 'hak-akses',
  access: 'hak-akses',
  karyawan: 'karyawan',
  members: 'karyawan',
  jabatan: 'jabatan',
  roles: 'jabatan',
  asisten: 'asisten',
  assistant: 'asisten',
  aktivitas: 'aktivitas',
  audit: 'aktivitas',
  media: 'media',
  sampah: 'sampah',
  trash: 'sampah',
  'hapus-toko': 'hapus-toko',
  danger: 'hapus-toko'
} as const

export type SettingsSectionSlug = (typeof SETTINGS_SECTION_MAP)[keyof typeof SETTINGS_SECTION_MAP]

export const MAX_QUERY_VALUE_LENGTH = 256
export const MAX_TOTAL_QUERY_LENGTH = 1024

const SAFE_EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,63}$/
const SAFE_TOKEN_RE = /^[A-Za-z0-9._-]{1,256}$/
const SAFE_ENTITY_ID_RE = /^[A-Za-z0-9_-]{1,80}$/
const POSITIVE_INT_RE = /^[1-9]\d{0,5}$/
const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/

export function hasControlChars(raw: string): boolean {
  for (let i = 0; i < raw.length; i += 1) {
    const code = raw.charCodeAt(i)
    if (code <= 0x1f || code === 0x7f) {
      return true
    }
  }
  return false
}

export function sanitizeEmailParam(raw: string | null | undefined): string | undefined {
  if (!raw || raw.length > MAX_QUERY_VALUE_LENGTH || hasControlChars(raw)) return undefined
  const trimmed = raw.trim()
  return SAFE_EMAIL_RE.test(trimmed) ? trimmed : undefined
}

export function sanitizeTokenParam(raw: string | null | undefined): string | undefined {
  if (!raw || raw.length > MAX_QUERY_VALUE_LENGTH || hasControlChars(raw)) return undefined
  const trimmed = raw.trim()
  return SAFE_TOKEN_RE.test(trimmed) ? trimmed : undefined
}

export function normalizeSettingsContext(
  raw: string | null | undefined
): SettingsContextSlug | null {
  if (!raw || raw.length > 32 || hasControlChars(raw)) return null
  return SETTINGS_CONTEXT_MAP[raw.trim().toLowerCase() as keyof typeof SETTINGS_CONTEXT_MAP] ?? null
}

export function normalizeSettingsSection(
  raw: string | null | undefined
): SettingsSectionSlug | null {
  if (!raw || raw.length > 32 || hasControlChars(raw)) return null
  return SETTINGS_SECTION_MAP[raw.trim().toLowerCase() as keyof typeof SETTINGS_SECTION_MAP] ?? null
}

function firstParam(params: URLSearchParams, ...keys: string[]): string | null {
  for (const key of keys) {
    const value = params.get(key)
    if (value !== null) return value
  }
  return null
}

function sanitizeSettingsParams(params: URLSearchParams): URLSearchParams {
  const clean = new URLSearchParams()
  const context = normalizeSettingsContext(firstParam(params, 'konteks', 'context'))
  const section = normalizeSettingsSection(firstParam(params, 'bagian', 'section'))
  if (context) clean.set('konteks', context)
  if (section) clean.set('bagian', section)
  return clean
}

function sanitizePurchaseOrderParams(params: URLSearchParams): URLSearchParams {
  const clean = new URLSearchParams()
  const barang = params.get('barang')?.trim() ?? ''
  const jumlah = params.get('jumlah')?.trim() ?? ''
  const pemasok = params.get('pemasok')?.trim() ?? ''
  if (barang && SAFE_ENTITY_ID_RE.test(barang)) clean.set('barang', barang)
  if (jumlah && POSITIVE_INT_RE.test(jumlah)) clean.set('jumlah', jumlah)
  if (pemasok && SAFE_ENTITY_ID_RE.test(pemasok)) clean.set('pemasok', pemasok)
  return clean
}

type ParamRule = (value: string) => boolean

const isDateKey: ParamRule = (value) => DATE_KEY_RE.test(value)
const oneOf =
  (allowed: readonly (string | number)[]): ParamRule =>
  (value) =>
    allowed.some((item) => String(item) === value)

const OVERVIEW_FILTER_RULES: Record<string, ParamRule> = {
  rentang: oneOf(INSIGHT_PRESET_DAYS),
  dari: isDateKey,
  sampai: isDateKey,
  kategori: (value) => value.length <= 60 && !hasControlChars(value),
  menu: (value) => SAFE_ENTITY_ID_RE.test(value)
}

const CASHFLOW_FILTER_RULES: Record<string, ParamRule> = {
  periode: oneOf(CASHFLOW_SUMMARY_PERIODS),
  dari: isDateKey,
  sampai: isDateKey,
  kategori: oneOf(CASHFLOW_CATEGORIES),
  bayar: oneOf(POS_PAYMENT_METHODS)
}

const isSearchText: ParamRule = (value) => value.length <= 80 && !hasControlChars(value)

const ADMIN_FILTER_RULES: Record<string, Record<string, ParamRule>> = {
  '/toko': {
    q: isSearchText,
    status: oneOf(WORKSPACE_STATUSES),
    jenis: oneOf(BUSINESS_TYPES),
    masalah: oneOf(ADMIN_STUCK_FILTERS)
  },
  '/pemantauan': {
    tampilan: oneOf(INCIDENT_VIEW_FILTERS),
    sumber: oneOf(INCIDENT_SCOPES),
    tingkat: oneOf(INCIDENT_SEVERITIES),
    masalah: (value) => SAFE_ENTITY_ID_RE.test(value)
  },
  '/pengguna': { q: isSearchText, status: oneOf(ADMIN_USER_FILTERS) },
  '/aktivitas': { kategori: oneOf(AUDIT_EVENT_CATEGORIES) }
}

export function sanitizeAdminSubpathQuery(
  subpath: string,
  params: URLSearchParams
): URLSearchParams {
  if (params.toString().length > MAX_TOTAL_QUERY_LENGTH) {
    return new URLSearchParams()
  }
  return sanitizeByRules(params, ADMIN_FILTER_RULES[subpath] ?? {})
}

function sanitizeByRules(
  params: URLSearchParams,
  rules: Record<string, ParamRule>
): URLSearchParams {
  const clean = new URLSearchParams()
  for (const [key, value] of params) {
    if (Object.hasOwn(rules, key) && !clean.has(key) && rules[key](value)) clean.set(key, value)
  }
  return clean
}

const PRODUCT_TYPE_FILTER_RULES: Record<string, ParamRule> = {
  tipe: oneOf(['menu', 'bahan'])
}

export function sanitizeDashboardSubpathQuery(
  subpath: string,
  params: URLSearchParams
): URLSearchParams {
  if (params.toString().length > MAX_TOTAL_QUERY_LENGTH) {
    return new URLSearchParams()
  }
  if (subpath === '/pengaturan') return sanitizeSettingsParams(params)
  if (subpath === '/produk' || subpath === '/produk/kategori') {
    return sanitizeByRules(params, PRODUCT_TYPE_FILTER_RULES)
  }
  if (subpath === '/produk/pesanan') return sanitizePurchaseOrderParams(params)
  if (subpath === '') return sanitizeByRules(params, OVERVIEW_FILTER_RULES)
  if (subpath === '/keuangan') return sanitizeByRules(params, CASHFLOW_FILTER_RULES)
  return new URLSearchParams()
}

export function sanitizeAuthPageQuery(
  pathname: string,
  params: URLSearchParams,
  sanitizeNext: (raw: string | null) => string | null
): URLSearchParams {
  if (params.toString().length > MAX_TOTAL_QUERY_LENGTH) {
    return new URLSearchParams()
  }
  const clean = new URLSearchParams()
  if (pathname === '/masuk' || pathname === '/login') {
    const email = sanitizeEmailParam(params.get('email'))
    if (email) clean.set('email', email)
    if (firstParam(params, 'terverifikasi', 'verified') === '1') clean.set('terverifikasi', '1')
    if (firstParam(params, 'diatur-ulang', 'reset') === '1') clean.set('diatur-ulang', '1')
    if (params.get('sesi') === 'berakhir') clean.set('sesi', 'berakhir')
    const safeNext = sanitizeNext(firstParam(params, 'tujuan', 'next'))
    if (safeNext) clean.set('tujuan', safeNext)
    return clean
  }
  if (pathname === '/verifikasi-email' || pathname === '/verify-email') {
    const email = sanitizeEmailParam(params.get('email'))
    if (email) clean.set('email', email)
    const otp = firstParam(params, 'otp', 'otpSent')
    if (otp === '0' || otp === '1') clean.set('otp', otp)
    return clean
  }
  if (pathname === '/atur-ulang-kata-sandi' || pathname === '/reset-password') {
    const token = sanitizeTokenParam(params.get('token'))
    if (token) clean.set('token', token)
    if (params.get('error') === 'INVALID_TOKEN') clean.set('error', 'INVALID_TOKEN')
    return clean
  }
  return clean
}

export function isQueryParamsEqual(a: URLSearchParams, b: URLSearchParams): boolean {
  const entriesA = Array.from(a.entries())
  const entriesB = Array.from(b.entries())
  if (entriesA.length !== entriesB.length) return false
  for (let i = 0; i < entriesA.length; i += 1) {
    if (entriesA[i][0] !== entriesB[i][0] || entriesA[i][1] !== entriesB[i][1]) {
      return false
    }
  }
  return true
}
