import type { ProductItemType } from './enums'

export const APP_CONSTANTS = {
  REQUEST_ID_HEADER: 'x-request-id',
  NO_STORE_CACHE_CONTROL: 'no-store, no-cache, must-revalidate, private',
  MIN_PASSWORD_LENGTH: 8,
  MAX_PASSWORD_LENGTH: 128,
  SYNTHETIC_LOGIN_DOMAIN: '.nadi.local',
  AUTO_SNOOZE_EXPIRED_STREAK: 3,
  AUTO_SNOOZE_LOOKBACK_DAYS: 14,
  SUGGESTION_QUIET_DAYS: 7,
  FOLLOW_UP_AFTER_DAYS: 21,
  FOLLOW_UP_GAP_DAYS: 14
} as const

export const DEFAULT_PRODUCT_CATEGORY = 'Umum'
export const DEFAULT_MATERIAL_CATEGORY = 'Bahan Baku'

export function getDefaultCategory(itemType: ProductItemType = 'finished_good'): string {
  return itemType === 'raw_material' ? DEFAULT_MATERIAL_CATEGORY : DEFAULT_PRODUCT_CATEGORY
}
