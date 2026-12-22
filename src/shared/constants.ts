export const APP_CONSTANTS = {
  REQUEST_ID_HEADER: 'x-request-id',
  NO_STORE_CACHE_CONTROL: 'no-store, no-cache, must-revalidate, private',
  MAX_MUTATION_BODY_BYTES: 512 * 1024,
  DEFAULT_API_TIMEOUT_MS: 25000
} as const
