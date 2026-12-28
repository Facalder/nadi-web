import 'server-only'
import { z } from 'zod'
import { BadRequestError, ForbiddenError } from '@/server/api/errors'
import { checkoutPosTransaction } from '@/server/modules/pos/pos.service'
import { POS_PAYMENT_METHODS } from '@/shared/enums'
import { hasPermission } from '@/shared/permissions'
import type { BuildExecutionContext, ExecutionActionDraft } from './hitl-execution-ops'

const payloadSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        qty: z.number().int().min(1).max(99),
        note: z.string().max(120).nullable()
      })
    )
    .min(1)
    .max(12),
  orderType: z.enum(['dine_in', 'takeaway']),
  tableLabel: z.string().max(20).optional(),
  customerName: z.string().max(80).optional(),
  paymentMethod: z.enum(POS_PAYMENT_METHODS),
  totalIdr: z.number().int().min(0)
})

export async function buildSalesOrderStatements(
  ctx: BuildExecutionContext
): Promise<ExecutionActionDraft> {
  const parsed = payloadSchema.safeParse(ctx.payload)
  if (!parsed.success) throw new BadRequestError('Isi saran pesanan tidak valid')
  if (ctx.isModified) {
    throw new BadRequestError('Saran ini tidak bisa diubah. Tolak lalu minta yang baru.')
  }
  const { runtime } = ctx
  if (!runtime || !hasPermission(ctx.actorPermissions ?? [], 'pos:transact')) {
    throw new ForbiddenError('Jabatanmu belum memiliki izin mencatat pesanan')
  }
  if (!runtime.actor.emailVerified) {
    throw new ForbiddenError('Verifikasi email dulu sebelum menjalankan saran ini')
  }
  const { totalIdr, ...order } = parsed.data
  const { transaction } = await checkoutPosTransaction(
    runtime.actor,
    { ...order, amountPaidIdr: totalIdr, idempotencyKey: `ai-${ctx.proposal.id}` },
    runtime.bindings
  )
  return {
    statements: [],
    executedEntityType: 'pos_transaction',
    executedEntityId: transaction.id
  }
}
