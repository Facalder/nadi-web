import 'server-only'
import { z } from 'zod'
import { ACCESS_OPERATIONS } from '@/shared/access-operation'
import { permissionSchema } from '@/shared/permissions'

const permissionListSchema = z.array(permissionSchema).max(40).optional()

export const accessOperationActionSchema = z.object({
  kind: z.literal('manage_access'),
  operation: z.enum(ACCESS_OPERATIONS),
  target: z.string().trim().min(1).max(120),
  roleName: z.string().trim().min(2).max(60).optional(),
  jobTitle: z.string().trim().min(1).max(80).optional(),
  name: z.string().trim().min(2).max(60).optional(),
  addPermissions: permissionListSchema,
  removePermissions: permissionListSchema,
  maxPoAmountIdr: z.number().int().min(0).max(1_000_000_000).optional(),
  maxDiscountPercent: z.number().int().min(0).max(100).optional(),
  reason: z.string().trim().min(3).max(240).optional()
})
