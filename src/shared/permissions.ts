import { z } from 'zod'
import type { WorkspaceRole } from './enums'

export const APP_PERMISSIONS = [
  'workspace:read',
  'workspace:manage',
  'roles:read',
  'roles:manage',
  'members:read',
  'members:manage',
  'pos:shift',
  'pos:transact',
  'pos:void',
  'pos:kitchen',
  'products:read',
  'products:manage',
  'stock:operate',
  'suppliers:read',
  'suppliers:manage',
  'promos:read',
  'promos:manage',
  'customers:read',
  'customers:manage',
  'cashflow:read',
  'cashflow:manage',
  'imports:manage',
  'forecast:read',
  'forecast:manage',
  'ai:read',
  'ai:approve_draft',
  'ai:approve_critical',
  'ai:governance',
  'media:read',
  'media:manage',
  'audit:read',
  'trash:manage'
] as const

export type Permission = (typeof APP_PERMISSIONS)[number]

export const permissionSchema = z.enum(APP_PERMISSIONS)

export const rolePermissionsSchema = z
  .array(permissionSchema)
  .transform((items) => Array.from(new Set(items)))

export type MemberPermissionOverrides = {
  grant: Permission[]
  revoke: Permission[]
}

export const extraPermissionsSchema = z
  .object({
    grant: z.array(permissionSchema).default([]),
    revoke: z.array(permissionSchema).default([])
  })
  .strict()
  .transform((val) => ({
    grant: Array.from(new Set(val.grant)),
    revoke: Array.from(new Set(val.revoke))
  }))
  .superRefine((val, ctx) => {
    const revokeSet = new Set(val.revoke)
    const overlap = val.grant.filter((perm) => revokeSet.has(perm))
    if (overlap.length > 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['grant'],
        message: `Permission tidak boleh ada di grant dan revoke sekaligus: ${overlap.join(', ')}`
      })
    }
  })

export type SystemRoleDefinition = {
  systemKey: WorkspaceRole
  slug: string
  name: string
  description: string
  permissions: readonly Permission[]
}

export const SYSTEM_ROLE_SLUGS: Record<WorkspaceRole, string> = {
  owner: 'pemilik',
  manager: 'manajer',
  cashier: 'kasir',
  staff: 'staf'
}

export const SYSTEM_ROLE_DEFINITIONS: readonly SystemRoleDefinition[] = [
  {
    systemKey: 'owner',
    slug: SYSTEM_ROLE_SLUGS.owner,
    name: 'Pemilik Usaha',
    description: 'Akses penuh seluruh operasional toko, peran, karyawan, dan tata kelola AI',
    permissions: APP_PERMISSIONS
  },
  {
    systemKey: 'manager',
    slug: SYSTEM_ROLE_SLUGS.manager,
    name: 'Manajer Operasional',
    description:
      'Kelola operasional harian, void POS, inventori, dan persetujuan dalam batas delegasi',
    permissions: [
      'workspace:read',
      'roles:read',
      'members:read',
      'pos:shift',
      'pos:transact',
      'pos:void',
      'pos:kitchen',
      'products:read',
      'products:manage',
      'stock:operate',
      'suppliers:read',
      'suppliers:manage',
      'promos:read',
      'promos:manage',
      'customers:read',
      'customers:manage',
      'cashflow:read',
      'cashflow:manage',
      'imports:manage',
      'forecast:read',
      'forecast:manage',
      'ai:read',
      'ai:approve_draft',
      'ai:approve_critical',
      'media:read',
      'media:manage',
      'audit:read'
    ]
  },
  {
    systemKey: 'cashier',
    slug: SYSTEM_ROLE_SLUGS.cashier,
    name: 'Kasir',
    description: 'Buka/tutup shift kasir, checkout POS, pelanggan, dan pantau kesiapan pesanan',
    permissions: [
      'workspace:read',
      'pos:shift',
      'pos:transact',
      'pos:kitchen',
      'products:read',
      'promos:read',
      'customers:read',
      'customers:manage',
      'media:read'
    ]
  },
  {
    systemKey: 'staff',
    slug: SYSTEM_ROLE_SLUGS.staff,
    name: 'Staf Operasional',
    description: 'Antrean pesanan dapur, cek katalog produk, dan penerimaan stok dasar',
    permissions: [
      'workspace:read',
      'pos:kitchen',
      'products:read',
      'stock:operate',
      'suppliers:read',
      'promos:read',
      'media:read'
    ]
  }
] as const

const PERMISSION_SET = new Set<string>(APP_PERMISSIONS)

export function parseRolePermissionsJson(raw: string | null | undefined): Permission[] {
  if (!raw) {
    return []
  }
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) {
      return []
    }
    if (parsed.includes('*')) {
      return [...APP_PERMISSIONS]
    }
    const valid = parsed.filter(
      (item): item is Permission => typeof item === 'string' && PERMISSION_SET.has(item)
    )
    return Array.from(new Set(valid))
  } catch {
    return []
  }
}

export function parseExtraPermissionsJson(
  raw: string | null | undefined
): MemberPermissionOverrides {
  if (!raw) {
    return { grant: [], revoke: [] }
  }
  try {
    const parsed = JSON.parse(raw) as unknown
    const result = extraPermissionsSchema.safeParse(parsed)
    return result.success ? result.data : { grant: [], revoke: [] }
  } catch {
    return { grant: [], revoke: [] }
  }
}

export function resolveEffectivePermissions(input: {
  systemKey: WorkspaceRole | null
  rolePermissions: readonly Permission[]
  overrides?: MemberPermissionOverrides | null
}): Permission[] {
  if (input.systemKey === 'owner') {
    return [...APP_PERMISSIONS]
  }
  const effective = new Set<Permission>(input.rolePermissions)
  for (const granted of input.overrides?.grant ?? []) {
    effective.add(granted)
  }
  for (const revoked of input.overrides?.revoke ?? []) {
    effective.delete(revoked)
  }
  return APP_PERMISSIONS.filter((perm) => effective.has(perm))
}

export function hasPermission(effective: readonly Permission[], required: Permission): boolean {
  return effective.includes(required)
}

export function isSubsetPermissions(
  candidate: readonly Permission[],
  allowed: readonly Permission[]
): boolean {
  const allowedSet = new Set(allowed)
  return candidate.every((perm) => allowedSet.has(perm))
}
