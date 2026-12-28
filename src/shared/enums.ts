export const USER_ROLES = ['super_admin', 'user'] as const
export type UserRole = (typeof USER_ROLES)[number]

export const WORKSPACE_ROLES = ['owner', 'manager', 'cashier', 'staff'] as const
export type WorkspaceRole = (typeof WORKSPACE_ROLES)[number]

export const BUSINESS_TYPES = [
  'coffee_shop',
  'culinary',
  'catering',
  'bakery',
  'beverage_snack',
  'other_fnb'
] as const
export type BusinessType = (typeof BUSINESS_TYPES)[number]

export const WORKSPACE_STATUSES = ['active', 'suspended'] as const
export type WorkspaceStatus = (typeof WORKSPACE_STATUSES)[number]

export const PRODUCT_ITEM_TYPES = ['finished_good', 'raw_material'] as const
export type ProductItemType = (typeof PRODUCT_ITEM_TYPES)[number]

export const PRODUCT_UNITS = ['pcs', 'gram', 'ml', 'kg', 'liter', 'porsi'] as const
export type ProductUnit = (typeof PRODUCT_UNITS)[number]

export const CUSTOMER_SEGMENTS = ['new', 'regular', 'vip', 'dormant'] as const
export type CustomerSegment = (typeof CUSTOMER_SEGMENTS)[number]

export const PROMO_TYPES = ['percentage', 'fixed', 'bundle'] as const
export type PromoType = (typeof PROMO_TYPES)[number]

export const PURCHASE_ORDER_STATUSES = ['draft', 'issued', 'received', 'cancelled'] as const
export type PurchaseOrderStatus = (typeof PURCHASE_ORDER_STATUSES)[number]

export const IMPORT_TYPES = ['transactions', 'products', 'customers', 'expenses'] as const
export type ImportType = (typeof IMPORT_TYPES)[number]

export const IMPORT_STATUSES = ['uploaded', 'validated', 'committed', 'failed'] as const
export type ImportStatus = (typeof IMPORT_STATUSES)[number]

export const POS_SHIFT_STATUSES = ['open', 'closed'] as const
export type PosShiftStatus = (typeof POS_SHIFT_STATUSES)[number]

export const POS_ORDER_TYPES = ['dine_in', 'takeaway', 'retail'] as const
export type PosOrderType = (typeof POS_ORDER_TYPES)[number]
export const SERVICE_ORDER_TYPES = ['dine_in', 'takeaway'] as const satisfies PosOrderType[]

export const POS_FULFILLMENT_STATUSES = [
  'queued',
  'preparing',
  'ready',
  'completed',
  'voided'
] as const
export type PosFulfillmentStatus = (typeof POS_FULFILLMENT_STATUSES)[number]

export const POS_PAYMENT_METHODS = ['cash', 'qris', 'transfer', 'card'] as const
export type PosPaymentMethod = (typeof POS_PAYMENT_METHODS)[number]

export const POS_TRANSACTION_STATUSES = ['completed', 'voided'] as const
export type PosTransactionStatus = (typeof POS_TRANSACTION_STATUSES)[number]

export const POS_ENTRY_SOURCES = ['pos_local', 'csv_import', 'excel_import'] as const
export type PosEntrySource = (typeof POS_ENTRY_SOURCES)[number]

export const CASHFLOW_ENTRY_TYPES = ['expense', 'other_income'] as const
export type CashflowEntryType = (typeof CASHFLOW_ENTRY_TYPES)[number]

export const CASHFLOW_CATEGORIES = [
  'bahan_baku',
  'operasional',
  'gaji',
  'marketing',
  'lainnya',
  'uncategorized'
] as const
export type CashflowCategory = (typeof CASHFLOW_CATEGORIES)[number]

export const CASHFLOW_ENTRY_SOURCES = [
  'manual',
  'csv_import',
  'excel_import',
  'purchase_order'
] as const
export type CashflowEntrySource = (typeof CASHFLOW_ENTRY_SOURCES)[number]

export const CASHFLOW_SUMMARY_PERIODS = ['today', '7d', '30d', 'all'] as const
export type CashflowSummaryPeriod = (typeof CASHFLOW_SUMMARY_PERIODS)[number]

export const STOCK_MOVEMENT_TYPES = [
  'pos_sale',
  'pos_recipe_sale',
  'pos_void',
  'po_receipt',
  'manual_adjustment',
  'ai_approved_adjustment',
  'import_seed'
] as const
export type StockMovementType = (typeof STOCK_MOVEMENT_TYPES)[number]

export const CALENDAR_EVENT_CATEGORIES = [
  'payday',
  'national_holiday',
  'weekend_peak',
  'local_event'
] as const
export type CalendarEventCategory = (typeof CALENDAR_EVENT_CATEGORIES)[number]

export const FORECAST_HORIZON_TYPES = ['daily', 'weekly'] as const
export type ForecastHorizonType = (typeof FORECAST_HORIZON_TYPES)[number]

export const FORECAST_METHODS = ['seasonal_baseline', 'weighted_calendar_ts'] as const
export type ForecastMethod = (typeof FORECAST_METHODS)[number]

export const AI_RISK_TIERS = [1, 2] as const
export type AiRiskTier = (typeof AI_RISK_TIERS)[number]

export const AI_AGENT_TRIGGER_TYPES = [
  'proactive_scan',
  'scheduled_daily',
  'scheduled_weekly',
  'scheduled_monthly',
  'scheduled_yearly',
  'post_import',
  'low_stock_event',
  'manual'
] as const
export type AiAgentTriggerType = (typeof AI_AGENT_TRIGGER_TYPES)[number]

export const AI_AGENT_RUN_STATUSES = [
  'running',
  'completed',
  'skipped_no_changes',
  'halted_kill_switch',
  'failed'
] as const
export type AiAgentRunStatus = (typeof AI_AGENT_RUN_STATUSES)[number]

export const AI_REPORT_PERIODS = [
  'realtime_warning',
  'daily',
  'weekly',
  'monthly',
  'yearly'
] as const
export type AiReportPeriod = (typeof AI_REPORT_PERIODS)[number]

export const AI_INSIGHT_TYPES = [
  'business_health_pulse',
  'data_readiness',
  'daily_cashflow',
  'stockout_warning',
  'overstock_warning',
  'slow_moving',
  'calendar_opportunity',
  'shift_variance_alert',
  'periodic_summary'
] as const
export type AiInsightType = (typeof AI_INSIGHT_TYPES)[number]
export const BUSINESS_HEALTH_STATUSES = ['healthy', 'attention', 'critical'] as const
export type BusinessHealthStatus = (typeof BUSINESS_HEALTH_STATUSES)[number]

export const AI_INSIGHT_SEVERITIES = ['info', 'warning', 'critical'] as const
export type AiInsightSeverity = (typeof AI_INSIGHT_SEVERITIES)[number]

export const AI_ACTION_TYPES = [
  'po_draft',
  'promo_draft',
  'bundle_draft',
  'customer_followup_draft',
  'expense_categorization',
  'po_issue',
  'promo_activate',
  'price_change_apply',
  'customer_blast_simulate',
  'stock_adjustment_apply',
  'starter_data_seed',
  'catalog_batch_apply',
  'role_create',
  'customer_create',
  'cashflow_create',
  'calendar_event_create',
  'record_change_apply',
  'store_operation_apply',
  'access_operation_apply',
  'sales_order_apply'
] as const
export type AiActionType = (typeof AI_ACTION_TYPES)[number]
export const CUSTOMER_ACTION_TYPES: readonly AiActionType[] = [
  'customer_followup_draft',
  'customer_blast_simulate'
]
export const AI_PROPOSAL_STATUSES = [
  'draft',
  'dismissed',
  'pending_approval',
  'approved',
  'modified_approved',
  'rejected',
  'executed',
  'stale_conflict',
  'execution_failed',
  'expired',
  'halted_by_kill_switch'
] as const
export type AiProposalStatus = (typeof AI_PROPOSAL_STATUSES)[number]

export const PROPOSAL_DECISION_REASONS = [
  'too_expensive',
  'bad_timing',
  'wrong_quantity',
  'already_handled',
  'not_suitable',
  'other'
] as const
export type ProposalDecisionReason = (typeof PROPOSAL_DECISION_REASONS)[number]
export { PROPOSAL_DECISION_REASON_LABELS } from './hitl-labels'

export const AI_TARGET_ENTITY_TYPES = [
  'product',
  'promo',
  'purchase_order',
  'cashflow_entry',
  'customer_message',
  'workspace'
] as const
export type AiTargetEntityType = (typeof AI_TARGET_ENTITY_TYPES)[number]

export const MESSAGE_SIMULATION_CHANNELS = ['whatsapp_simulation', 'whatsapp_link'] as const
export type MessageSimulationChannel = (typeof MESSAGE_SIMULATION_CHANNELS)[number]

export const MESSAGE_SIMULATION_STATUSES = [
  'draft',
  'simulated_sent',
  'cancelled',
  'opened'
] as const
export type MessageSimulationStatus = (typeof MESSAGE_SIMULATION_STATUSES)[number]

export const SCAN_INTERVAL_HOURS = [6, 24, 72, 168] as const
export type ScanIntervalPresetHours = (typeof SCAN_INTERVAL_HOURS)[number]
export const SCAN_INTERVAL_MIN_HOURS = 1
export const SCAN_INTERVAL_MAX_HOURS = 720
export const SCAN_INTERVAL_MIN_MINUTES = 5
export const SCAN_INTERVAL_MAX_MINUTES = 43200
export const SCAN_INTERVAL_UNITS = ['minutes', 'hours', 'days'] as const
export type ScanIntervalUnit = (typeof SCAN_INTERVAL_UNITS)[number]
export type ScanIntervalHours = number

export const AUDIT_EVENT_CATEGORIES = [
  'auth',
  'pos',
  'hitl',
  'governance',
  'trash',
  'platform'
] as const
export type AuditEventCategory = (typeof AUDIT_EVENT_CATEGORIES)[number]

export const TRASH_ENTITY_TYPES = [
  'workspace_role',
  'workspace_member',
  'product',
  'product_category',
  'menu_option_group',
  'supplier',
  'promo',
  'purchase_order',
  'customer',
  'cashflow_entry',
  'data_import',
  'media_asset',
  'business_calendar_event',
  'ai_insight',
  'ai_action_proposal',
  'ai_workflow',
  'customer_message_simulation'
] as const
export type TrashEntityType = (typeof TRASH_ENTITY_TYPES)[number]

export const MEDIA_ASSET_CATEGORIES = [
  'product',
  'workspace_logo',
  'cashflow_receipt',
  'document'
] as const
export type MediaAssetCategory = (typeof MEDIA_ASSET_CATEGORIES)[number]

export const NOTIFICATION_CATEGORIES = [
  'pos_kitchen',
  'ai_approval',
  'stock_alert',
  'import',
  'system'
] as const
export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number]

export const NOTIFICATION_SEVERITIES = ['info', 'warning', 'critical'] as const
export type NotificationSeverity = (typeof NOTIFICATION_SEVERITIES)[number]
