import 'server-only'
import type {
  CashflowCategory,
  ImportStatus,
  ImportType,
  PosPaymentMethod,
  ProductItemType,
  ProductUnit
} from '@/shared/enums'

export type ImportRowError = {
  row: number
  message: string
}

export type DataImportDto = {
  id: string
  workspaceId: string
  uploadedBy: string | null
  importType: ImportType
  originalFilename: string
  mimeType: string
  fileSizeBytes: number
  isSynthetic: boolean
  status: ImportStatus
  totalRows: number
  importedRows: number
  failedRows: number
  errors: ImportRowError[]
  createdAt: string
  updatedAt: string
}

export type ListImportsQuery = {
  cursor?: string
  limit?: number
  importType?: ImportType
  status?: ImportStatus
}

export type ParsedProductRow = {
  sku: string | null
  name: string
  category: string
  itemType: ProductItemType
  unit: ProductUnit
  requiresKitchen: boolean
  sellPriceIdr: number
  costPriceIdr: number
  stockQty: number
  minStockThreshold: number
}

export type ParsedCustomerRow = {
  fullName: string
  phone: string | null
  email: string | null
  address: string | null
}

export type ParsedExpenseRow = {
  category: CashflowCategory
  description: string
  amountIdr: number
  occurredAt: Date
}

export type ParsedTransactionRow = {
  receiptNo: string | null
  productNameOrSku: string
  qty: number
  unitPriceIdr: number
  paymentMethod: PosPaymentMethod
  transactedAt: Date
  businessDate: string
}
