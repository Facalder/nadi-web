import 'server-only'
import { ValidationError } from '@/server/api/errors'
import { BUSINESS_TYPE_LABEL_ISSUE, hasBusinessTypeLabel } from '@/shared/auth-schemas'
import type { BusinessType } from '@/shared/enums'

type RequestedType = { businessType?: BusinessType; businessTypeLabel?: string }

export function resolveBusinessTypeLabel(
  requested: RequestedType,
  current?: { businessType: BusinessType; businessTypeLabel: string | null }
): string | null | undefined {
  if (requested.businessType === undefined && requested.businessTypeLabel === undefined) {
    return undefined
  }
  const businessType = requested.businessType ?? current?.businessType
  if (businessType !== 'other_fnb') return null
  const businessTypeLabel = requested.businessTypeLabel?.trim() || current?.businessTypeLabel
  if (!hasBusinessTypeLabel({ businessType, businessTypeLabel })) {
    throw new ValidationError(BUSINESS_TYPE_LABEL_ISSUE.message)
  }
  return businessTypeLabel
}
