import { z } from 'zod'

export type MenuOptionSnapshot = {
  groupName: string
  name: string
  priceDeltaIdr: number
}

const menuOptionSchema = z
  .object({
    id: z.string().uuid().optional(),
    name: z.string().trim().max(60, 'Nama pilihan terlalu panjang.'),
    priceDeltaIdr: z.number(),
    ingredientId: z.string().uuid().nullable(),
    ingredientQty: z.number().nullable(),
    isActive: z.boolean()
  })
  .strict()

const priceDeltaSchema = z.number().int().min(0).max(1000000000)
const ingredientQtySchema = z.number().int().min(1).max(100000)

function findOptionIssue(option: z.infer<typeof menuOptionSchema>): string | null {
  if (option.name.length === 0) return 'Isi nama setiap pilihan.'
  if (!priceDeltaSchema.safeParse(option.priceDeltaIdr).success) {
    return `Tambahan harga ${option.name} harus bilangan bulat, minimal 0.`
  }
  if (
    option.ingredientId !== null &&
    !ingredientQtySchema.safeParse(option.ingredientQty).success
  ) {
    return `Isi jumlah bahan ${option.name} dengan bilangan bulat, minimal 1.`
  }
  return null
}

export const optionGroupFormSchema = z
  .object({
    name: z.string().trim().min(1, 'Isi nama grup pilihan.').max(60),
    minSelect: z.number().int().min(0, 'Minimal pilih tidak boleh minus.').max(30),
    maxSelect: z.number().int().min(1, 'Maksimal pilih minimal 1.').max(30),
    options: z
      .array(menuOptionSchema)
      .min(1, 'Tambahkan minimal satu pilihan.')
      .max(30, 'Satu grup maksimal 30 pilihan.')
      .superRefine((options, ctx) => {
        const issue = options.map(findOptionIssue).find((message) => message !== null)
        if (issue) ctx.addIssue({ code: 'custom', message: issue })
        const names = new Set(options.map((option) => option.name.toLowerCase()))
        if (names.size !== options.length) {
          ctx.addIssue({ code: 'custom', message: 'Nama pilihan dalam satu grup harus berbeda.' })
        }
      })
  })
  .strict()
  .superRefine((group, ctx) => {
    if (group.minSelect > group.maxSelect) {
      ctx.addIssue({
        code: 'custom',
        path: ['maxSelect'],
        message: 'Maksimal pilih tidak boleh di bawah minimal pilih.'
      })
    }
    if (group.minSelect > group.options.filter((option) => option.isActive).length) {
      ctx.addIssue({
        code: 'custom',
        path: ['minSelect'],
        message: 'Minimal pilih melebihi jumlah pilihan yang aktif.'
      })
    }
  })

export type OptionGroupInput = z.infer<typeof optionGroupFormSchema>
