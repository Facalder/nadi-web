import type { ProductItemType } from './enums'

export const APP_CONSTANTS = {
  REQUEST_ID_HEADER: 'x-request-id',
  NO_STORE_CACHE_CONTROL: 'no-store, no-cache, must-revalidate, private',
  MAX_MUTATION_BODY_BYTES: 512 * 1024,
  MAX_IMPORT_FILE_BYTES: 5 * 1024 * 1024,
  DEFAULT_API_TIMEOUT_MS: 25000,
  MIN_PASSWORD_LENGTH: 8,
  MAX_PASSWORD_LENGTH: 128,
  SYNTHETIC_LOGIN_DOMAIN: '.nadi.local',
  TRASH_RETENTION_DAYS: 30,
  PROPOSAL_TTL_HOURS: 72,
  AUTO_SNOOZE_EXPIRED_STREAK: 3,
  AUTO_SNOOZE_LOOKBACK_DAYS: 14,
  AI_MAX_MODEL_RUNS_PER_DAY: 6,
  SUGGESTION_QUIET_DAYS: 7,
  FOLLOW_UP_AFTER_DAYS: 21,
  FOLLOW_UP_GAP_DAYS: 14
} as const

export const DEFAULT_PRODUCT_CATEGORY = 'Umum'
export const DEFAULT_MATERIAL_CATEGORY = 'Bahan Baku'

export function getDefaultCategory(itemType: ProductItemType = 'finished_good'): string {
  return itemType === 'raw_material' ? DEFAULT_MATERIAL_CATEGORY : DEFAULT_PRODUCT_CATEGORY
}
