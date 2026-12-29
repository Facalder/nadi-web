export const NOTIFICATION_CATEGORIES = [
  'pos_kitchen',
  'ai_approval',
  'stock_alert',
  'import',
  'system',
  'product_update'
] as const
export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number]

export const NOTIFICATION_SEVERITIES = ['info', 'warning', 'critical'] as const
export type NotificationSeverity = (typeof NOTIFICATION_SEVERITIES)[number]
