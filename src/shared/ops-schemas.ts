import { z } from 'zod'
import {
  BUSINESS_TYPE_LABEL_ISSUE,
  businessTypeFields,
  hasBusinessTypeLabel,
  isValidIanaTimezone
} from './auth-schemas'
import { APP_CONSTANTS } from './constants'
import {
  CALENDAR_EVENT_CATEGORIES,
  CASHFLOW_CATEGORIES,
  CASHFLOW_ENTRY_TYPES,
  SCAN_INTERVAL_MAX_MINUTES,
  SCAN_INTERVAL_MIN_MINUTES,
  SCAN_INTERVAL_UNITS
} from './enums'
import { resolveScanIntervalMinutes, SCAN_SCHEDULE_PRESETS } from './scan-schedule'
import { permissionSchema } from './permissions'
import { isReservedRoleSlug, ROLE_SLUG_RE } from './routes'

export const cashflowFormSchema = z.object({
  entryType: z.enum(CASHFLOW_ENTRY_TYPES),
  category: z.enum(CASHFLOW_CATEGORIES),
  description: z.string().trim().min(2, 'Tulis keterangan minimal 2 karakter.').max(240),
  amountIdr: z.number().int().min(1, 'Nominal harus lebih dari 0.').max(1000000000),
  useActiveShift: z.boolean()
})

export const deleteWorkspaceSchema = z.object({
  workspaceName: z.string().trim().min(1, 'Ketik nama toko.').max(100),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Kode berisi 6 angka.')
})

export const voidTransactionFormSchema = z.object({
  reason: z.string().trim().min(3, 'Tulis alasan pembatalan minimal 3 karakter.').max(240)
})

export const calendarEventFormSchema = z.object({
  eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Pilih tanggal yang valid.'),
  title: z.string().trim().min(2, 'Nama agenda minimal 2 karakter.').max(120),
  eventCategory: z.enum(CALENDAR_EVENT_CATEGORIES),
  impactWeightBps: z
    .number('Isi dampak ramai antara 50 dan 300.')
    .int()
    .min(5000, 'Isi dampak ramai antara 50 dan 300.')
    .max(30000, 'Isi dampak ramai antara 50 dan 300.'),
  isRecurringMonthly: z.boolean(),
  notes: z.string().trim().max(300)
})

export const provisionMemberFormSchema = z.object({
  name: z.string().trim().min(2, 'Nama karyawan minimal 2 karakter.').max(100),
  email: z.union([z.literal(''), z.string().trim().email('Format email belum sesuai.')]),
  temporaryPassword: z
    .string()
    .min(
      APP_CONSTANTS.MIN_PASSWORD_LENGTH,
      `Kata sandi minimal ${APP_CONSTANTS.MIN_PASSWORD_LENGTH} karakter.`
    )
    .max(APP_CONSTANTS.MAX_PASSWORD_LENGTH),
  roleId: z.string().uuid('Pilih jabatan karyawan.'),
  employeeCode: z.string().trim().max(32),
  jobTitle: z.string().trim().max(80)
})

export const resetMemberPasswordFormSchema = z.object({
  temporaryPassword: z
    .string()
    .min(
      APP_CONSTANTS.MIN_PASSWORD_LENGTH,
      `Kata sandi minimal ${APP_CONSTANTS.MIN_PASSWORD_LENGTH} karakter.`
    )
    .max(APP_CONSTANTS.MAX_PASSWORD_LENGTH)
})

export const updateMemberFormSchema = z.object({
  roleId: z.string().uuid('Pilih jabatan karyawan.'),
  employeeCode: z.string().trim().max(32, 'Kode karyawan maksimal 32 karakter.'),
  jobTitle: z.string().trim().max(80, 'Posisi maksimal 80 karakter.'),
  isActive: z.boolean(),
  extraPermissions: z.object({
    grant: z.array(permissionSchema),
    revoke: z.array(permissionSchema)
  })
})

export const accountProfileFormSchema = z.object({
  name: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter.').max(100)
})

export const changeAccountPasswordFormSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, 'Masukkan kata sandi saat ini.')
      .max(APP_CONSTANTS.MAX_PASSWORD_LENGTH),
    newPassword: z
      .string()
      .min(
        APP_CONSTANTS.MIN_PASSWORD_LENGTH,
        `Kata sandi baru minimal ${APP_CONSTANTS.MIN_PASSWORD_LENGTH} karakter.`
      )
      .max(APP_CONSTANTS.MAX_PASSWORD_LENGTH),
    confirmPassword: z.string().min(1, 'Ulangi kata sandi baru.'),
    revokeOtherSessions: z.boolean()
  })
  .superRefine((value, ctx) => {
    if (value.newPassword !== value.confirmPassword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['confirmPassword'],
        message: 'Konfirmasi kata sandi tidak sama.'
      })
    }
    if (value.currentPassword.length > 0 && value.currentPassword === value.newPassword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['newPassword'],
        message: 'Kata sandi baru harus berbeda dari kata sandi saat ini.'
      })
    }
  })

export const roleFormSchema = z.object({
  name: z.string().trim().min(2, 'Nama jabatan minimal 2 karakter.').max(60),
  slug: z
    .string()
    .trim()
    .max(60, 'Alamat peran maksimal 60 karakter.')
    .refine((value) => value === '' || (value.length >= 2 && ROLE_SLUG_RE.test(value)), {
      message: 'Gunakan huruf kecil, angka, dan tanda hubung saja (contoh: kepala-dapur).'
    })
    .refine((value) => value === '' || !isReservedRoleSlug(value), {
      message: 'Alamat peran ini dipakai sistem. Gunakan nama lain.'
    }),
  description: z.string().trim().max(240),
  permissions: z.array(permissionSchema).min(1, 'Pilih minimal satu izin.'),
  maxPoAmountIdr: z.number().int().min(-1).max(1000000000),
  maxDiscountPercent: z.number().int().min(-1).max(100)
})

export const workspaceContactFields = {
  address: z.string().trim().max(240, 'Alamat maksimal 240 karakter.'),
  phone: z
    .string()
    .trim()
    .max(32, 'Nomor telepon maksimal 32 karakter.')
    .regex(/^[\d+()\s-]*$/, 'Nomor telepon hanya boleh angka, spasi, dan tanda + ( ) -.'),
  receiptFooter: z.string().trim().max(200, 'Catatan struk maksimal 200 karakter.')
}

const ratePercentSchema = z
  .string()
  .trim()
  .regex(/^\d{1,2}([.,]\d{1,2})?$/, 'Isi persen dengan angka, misalnya 10 atau 5,5.')
  .transform((value) => Math.round(Number(value.replace(',', '.')) * 100))
  .refine((value) => value <= 3000, 'Tarif maksimal 30%.')

export const workspaceProfileFormSchema = z
  .object({
    name: z.string().trim().min(2, 'Nama toko minimal 2 karakter.').max(100),
    ...businessTypeFields,
    timezone: z.string().trim().min(3).max(64).refine(isValidIanaTimezone, {
      message: 'Zona waktu tidak valid.'
    }),
    ...workspaceContactFields,
    taxRateBps: ratePercentSchema,
    serviceRateBps: ratePercentSchema
  })
  .refine(hasBusinessTypeLabel, BUSINESS_TYPE_LABEL_ISSUE)

const poLimitSchema = z
  .number()
  .int('Isi nominal tanpa angka desimal.')
  .min(0, 'Batas belanja stok tidak boleh negatif.')
  .max(1000000000, 'Batas belanja stok maksimal Rp1.000.000.000.')

const discountLimitSchema = z
  .number()
  .int('Isi persen tanpa angka desimal.')
  .min(0, 'Batas diskon tidak boleh negatif.')
  .max(100, 'Batas diskon maksimal 100%.')

export const governancePolicyFormSchema = z
  .object({
    proactiveScanEnabled: z.boolean(),
    schedulePreset: z.enum(SCAN_SCHEDULE_PRESETS),
    customIntervalValue: z.string(),
    customIntervalUnit: z.enum(SCAN_INTERVAL_UNITS),
    maxPoAmountIdr: poLimitSchema,
    maxDiscountPercent: discountLimitSchema,
    managerMaxPoAmountIdr: poLimitSchema,
    managerMaxDiscountPercent: discountLimitSchema,
    autoRestockEnabled: z.boolean(),
    autoRestockMaxOrderIdr: poLimitSchema,
    autoRestockDailyMaxIdr: poLimitSchema
  })
  .superRefine((data, ctx) => {
    if (data.schedulePreset !== 'custom') return
    const minutes = resolveScanIntervalMinutes(
      data.schedulePreset,
      data.customIntervalValue,
      data.customIntervalUnit
    )
    if (minutes === null) {
      ctx.addIssue({
        code: 'custom',
        path: ['customIntervalValue'],
        message: 'Isi angka bulat minimal 1.'
      })
      return
    }
    if (minutes < SCAN_INTERVAL_MIN_MINUTES) {
      ctx.addIssue({
        code: 'custom',
        path: ['customIntervalValue'],
        message: 'Minimal 5 menit.'
      })
      return
    }
    if (minutes > SCAN_INTERVAL_MAX_MINUTES) {
      ctx.addIssue({
        code: 'custom',
        path: ['customIntervalValue'],
        message:
          data.customIntervalUnit === 'days'
            ? 'Maksimal 30 hari.'
            : data.customIntervalUnit === 'hours'
              ? 'Maksimal 720 jam (30 hari).'
              : 'Maksimal 43.200 menit (30 hari).'
      })
    }
  })

export const killSwitchReasonFormSchema = z.object({
  reason: z.string().trim().min(3, 'Tulis alasan singkat minimal 3 karakter.').max(240)
})

export const proposalDecisionNoteSchema = z.object({
  decisionNote: z.string().trim().max(400)
})

const orderLineEditSchema = z.object({
  productId: z.string().min(1),
  productName: z.string(),
  unit: z.string(),
  qtyOrdered: z.number().int('Isi jumlah bulat.').min(1, 'Jumlah minimal 1.'),
  unitCostIdr: z.number().int().min(0, 'Harga tidak boleh negatif.').max(1000000000)
})

export const orderEditFormSchema = z.object({ items: z.array(orderLineEditSchema).min(1) })

export const priceEditFormSchema = z.object({
  newSellPriceIdr: z.number().int().min(1, 'Isi harga baru.').max(1000000000)
})

export const promoEditFormSchema = z.object({
  discountValue: z.number().int('Isi angka bulat.').min(1, 'Diskon minimal 1.'),
  durationDays: z.number().int('Isi angka bulat.').min(1, 'Minimal 1 hari.').max(30)
})

export const messageEditFormSchema = z.object({
  messageTemplate: z.string().trim().min(3, 'Tulis pesannya.').max(800)
})

export const openShiftFormSchema = z.object({
  openingCashIdr: z.number().int().min(0, 'Modal awal tidak boleh negatif.').max(1000000000),
  notes: z.string().trim().max(240)
})

export const closeShiftFormSchema = z.object({
  actualCashIdr: z.number().int().min(0, 'Nominal kas tidak boleh negatif.').max(1000000000),
  notes: z.string().trim().max(240)
})

export const adminWorkspaceStatusFormSchema = z
  .object({
    status: z.enum(['active', 'suspended']),
    suspendedReason: z.string().trim().max(300)
  })
  .superRefine((value, ctx) => {
    if (value.status === 'suspended' && value.suspendedReason.length < 3) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['suspendedReason'],
        message: 'Tulis alasan penonaktifan minimal 3 karakter.'
      })
    }
  })
