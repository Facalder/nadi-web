import { z } from 'zod'
import { hasPermission, type Permission } from './permissions'

export const CHAT_WORKFLOW_TRIGGER_VALUES = [
  'daily_morning',
  'daily_evening',
  'weekly_friday',
  'low_stock',
  'custom_schedule',
  'interval',
  'shift_closed',
  'expense_spike',
  'sales_below_target'
] as const
export type ChatWorkflowTriggerValue = (typeof CHAT_WORKFLOW_TRIGGER_VALUES)[number]

export const CHAT_WORKFLOW_ACTION_VALUES = [
  'stock_check',
  'sales_recap',
  'promo_suggest',
  'restock_draft',
  'cashflow_recap',
  'dormant_customer_nudge',
  'custom_prompt',
  'open_shift',
  'close_shift'
] as const
export type ChatWorkflowActionValue = (typeof CHAT_WORKFLOW_ACTION_VALUES)[number]

export const WORKFLOW_OUTPUT_CHANNELS = ['notification', 'chat', 'proposal'] as const
export type WorkflowOutputChannel = (typeof WORKFLOW_OUTPUT_CHANNELS)[number]

export const WORKFLOW_EXECUTION_MODES = ['remind', 'auto'] as const
export type WorkflowExecutionMode = (typeof WORKFLOW_EXECUTION_MODES)[number]

export const WORKFLOW_EXECUTION_MODE_LABELS: Record<WorkflowExecutionMode, string> = {
  remind: 'Ingatkan saja',
  auto: 'Jalankan otomatis'
}

export const WORKFLOW_SEVERITY_VALUES = ['info', 'warning', 'critical'] as const
export type WorkflowSeverityValue = (typeof WORKFLOW_SEVERITY_VALUES)[number]

export const WORKFLOW_SEVERITY_LABELS: Record<WorkflowSeverityValue, string> = {
  info: 'Info biasa',
  warning: 'Perlu perhatian',
  critical: 'Mendesak'
}

export const WORKFLOW_OUTPUT_CHANNEL_LABELS: Record<WorkflowOutputChannel, string> = {
  notification: 'Notifikasi Aplikasi',
  chat: 'Ringkasan Obrolan',
  proposal: 'Antrean Persetujuan'
}

export const WORKFLOW_DAY_LABELS: Record<number, string> = {
  0: 'Min',
  1: 'Sen',
  2: 'Sel',
  3: 'Rab',
  4: 'Kam',
  5: 'Jum',
  6: 'Sab'
}

export const WORKFLOW_TRIGGER_LABELS: Record<ChatWorkflowTriggerValue, string> = {
  daily_morning: 'Setiap pagi (08.00)',
  daily_evening: 'Setiap sore (17.00)',
  weekly_friday: 'Setiap Jumat sore',
  low_stock: 'Saat ada stok menipis',
  custom_schedule: 'Jadwal jam & hari kustom',
  interval: 'Berulang setiap beberapa jam',
  shift_closed: 'Saat shift kasir ditutup',
  expense_spike: 'Saat pengeluaran melebihi batas',
  sales_below_target: 'Saat omzet di bawah target'
}

export const WORKFLOW_ACTION_LABELS: Record<ChatWorkflowActionValue, string> = {
  stock_check: 'Cek stok dan beri peringatan',
  sales_recap: 'Ringkas penjualan dan omzet',
  promo_suggest: 'Usulkan promo hemat',
  restock_draft: 'Siapkan draf belanja stok',
  cashflow_recap: 'Ringkas arus kas & pengeluaran',
  dormant_customer_nudge: 'Siapkan sapaan pelanggan lama',
  custom_prompt: 'Jalankan instruksi kustom AI',
  open_shift: 'Buka shift kasir',
  close_shift: 'Tutup shift kasir'
}

const TIME_HH_MM_RE = /^([01]\d|2[0-3]):[0-5]\d$/

export const workflowConditionSchema = z.object({
  scheduleTime: z
    .string()
    .regex(TIME_HH_MM_RE, 'Format jam harus HH:mm (contoh 07:30).')
    .optional(),
  daysOfWeek: z.array(z.number().int().min(0).max(6)).max(7).optional(),
  intervalHours: z.number().int().min(1).max(168).optional(),
  categoryFilter: z.string().trim().max(60).optional(),
  thresholdAmountIdr: z.number().int().min(0).max(1_000_000_000).optional(),
  stockBufferMultiplier: z.number().min(1).max(3).optional(),
  cooldownHours: z.number().int().min(1).max(168).optional(),
  quietHoursStart: z.string().regex(TIME_HH_MM_RE, 'Format jam tenang harus HH:mm.').optional(),
  quietHoursEnd: z.string().regex(TIME_HH_MM_RE, 'Format jam tenang harus HH:mm.').optional()
})

export type WorkflowConditionConfig = z.infer<typeof workflowConditionSchema>

export const workflowActionConfigSchema = z.object({
  outputChannel: z.enum(WORKFLOW_OUTPUT_CHANNELS).default('notification'),
  notificationSeverity: z.enum(WORKFLOW_SEVERITY_VALUES).default('info'),
  secondaryActionType: z.enum(CHAT_WORKFLOW_ACTION_VALUES).optional(),
  customPrompt: z.string().trim().max(300).optional(),
  maxDiscountPercent: z.number().int().min(1).max(50).optional(),
  promoDurationDays: z.number().int().min(1).max(30).optional(),
  openingCashIdr: z.number().int().min(0).max(1_000_000_000).optional(),
  executionMode: z.enum(WORKFLOW_EXECUTION_MODES).optional()
})

export type WorkflowActionConfig = z.infer<typeof workflowActionConfigSchema>

const IMAGE_DATA_URL_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/

export const chatAttachmentSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('image'),
    name: z.string().trim().min(1).max(120),
    mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
    dataUrl: z
      .string()
      .max(380_000, 'Ukuran gambar terlalu besar (maksimal ~280 KB setelah kompresi).')
      .regex(IMAGE_DATA_URL_RE, 'Format gambar harus JPEG, PNG, atau WebP.')
  }),
  z.object({
    kind: z.literal('csv'),
    name: z.string().trim().min(1).max(120),
    mimeType: z.string().trim().max(80).default('text/csv'),
    content: z.string().min(1, 'Isi berkas CSV tidak boleh kosong.').max(40_000)
  })
])

export type ChatAttachmentInput = z.infer<typeof chatAttachmentSchema>

export const chatMessageInputSchema = z.object({
  message: z.string().trim().min(1, 'Tulis pesan terlebih dahulu.').max(1500),
  threadId: z.string().uuid().optional(),
  clientMessageId: z.string().uuid().optional(),
  attachments: z.array(chatAttachmentSchema).max(3).optional()
})

export const createWorkflowFormSchema = z
  .object({
    name: z.string().trim().min(3, 'Nama alur kerja minimal 3 karakter.').max(80),
    description: z.string().trim().max(240),
    triggerType: z.enum(CHAT_WORKFLOW_TRIGGER_VALUES),
    actionType: z.enum(CHAT_WORKFLOW_ACTION_VALUES),
    condition: workflowConditionSchema.optional(),
    actionConfig: workflowActionConfigSchema.optional()
  })
  .superRefine((val, ctx) => {
    if (val.actionType === 'custom_prompt' && !val.actionConfig?.customPrompt?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['actionConfig', 'customPrompt'],
        message: 'Tulis instruksi kustom untuk asisten.'
      })
    }
  })

export const updateWorkflowSchema = z.object({
  isActive: z.boolean().optional(),
  name: z.string().trim().min(3).max(80).optional(),
  description: z.string().trim().max(240).optional(),
  triggerType: z.enum(CHAT_WORKFLOW_TRIGGER_VALUES).optional(),
  actionType: z.enum(CHAT_WORKFLOW_ACTION_VALUES).optional(),
  condition: workflowConditionSchema.optional(),
  actionConfig: workflowActionConfigSchema.optional()
})

export const toggleWorkflowSchema = updateWorkflowSchema

export type ChatPromptTemplate = {
  id: string
  label: string
  hint: string
  prompt: string
  requiredPermission?: Permission
}

export const CHAT_PROMPT_TEMPLATES: readonly ChatPromptTemplate[] = [
  {
    id: 'daily-recap',
    label: 'Ringkas toko hari ini',
    hint: 'Lihat omzet, transaksi, dan kondisi stok sekarang',
    prompt: 'Ringkaskan kondisi toko, omzet, dan stok hari ini dengan bahasa sederhana.',
    requiredPermission: 'forecast:read'
  },
  {
    id: 'low-stock-check',
    label: 'Cek stok yang hampir habis',
    hint: 'Daftar menu dan bahan yang perlu segera ditambah',
    prompt: 'Cek menu dan bahan baku yang stoknya hampir habis atau sudah kosong.',
    requiredPermission: 'products:read'
  },
  {
    id: 'starter-setup',
    label: 'Bantu isi menu & bahan awal',
    hint: 'Rekomendasi otomatis sesuai jenis usaha tokomu',
    prompt:
      'Bantu siapkan rekomendasi menu jual, bahan baku, resep, dan pemasok awal untuk tokomu.',
    requiredPermission: 'products:manage'
  },
  {
    id: 'promo-idea',
    label: 'Buatkan ide promo minggu ini',
    hint: 'Siapkan draf promo yang aman untuk menarik pembeli',
    prompt: 'Buatkan 1 saran promo diskon ringan 10% selama 7 hari yang cocok untuk tokomu.',
    requiredPermission: 'promos:manage'
  },
  {
    id: 'create-workflow',
    label: 'Buat alur kerja otomatis',
    hint: 'Misalnya cek stok setiap pagi atau ringkas omzet sore',
    prompt: 'Buatkan alur kerja otomatis untuk cek stok setiap pagi dan ingatkan bahan yang tipis.',
    requiredPermission: 'ai:approve_draft'
  },
  {
    id: 'active-promos',
    label: 'Lihat promo aktif hari ini',
    hint: 'Cek diskon yang bisa ditawarkan ke pembeli',
    prompt: 'Promo apa saja yang sedang aktif hari ini?',
    requiredPermission: 'promos:read'
  },
  {
    id: 'shift-status',
    label: 'Cek status shift kasir',
    hint: 'Lihat shift yang sedang berjalan sekarang',
    prompt: 'Bagaimana status shift kasir saat ini?',
    requiredPermission: 'pos:shift'
  }
]

export function getTemplatesForPermissions(
  permissions: readonly Permission[]
): ChatPromptTemplate[] {
  return CHAT_PROMPT_TEMPLATES.filter(
    (item) => !item.requiredPermission || hasPermission(permissions, item.requiredPermission)
  ).slice(0, 5)
}
