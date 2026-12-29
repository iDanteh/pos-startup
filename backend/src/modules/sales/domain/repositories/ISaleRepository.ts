// CONTRATO — Sales Module
// Implementar en: src/modules/sales/infrastructure/repositories/SaleRepository.ts

import { PoolClient } from 'pg'

export interface SaleRecord {
  id:             string
  tenantId:       string
  cashSessionId:  string
  terminalId:     string
  userId:         string
  customerId?:    string
  tableId?:       string
  orderId?:       string
  status:         'OPEN' | 'CLOSED' | 'CANCELLED' | 'REFUNDED' | 'PARTIAL_REFUND'
  channel:        'POS' | 'ONLINE' | 'DELIVERY'
  subtotal:       number
  taxAmount:      number
  discountAmount: number
  total:          number
  createdAt:      Date
  closedAt?:      Date
  items:          SaleItemRecord[]
  payments:       PaymentRecord[]
}

export interface SaleItemRecord {
  id:             string
  saleId:         string
  tenantId:       string
  productId:      string
  variantId?:     string
  productName:    string
  unitPrice:      number
  taxRate:        number
  taxIncluded:    boolean
  quantity:       number
  discountAmount: number
  subtotal:       number
  taxAmount:      number
  total:          number
}

export interface PaymentRecord {
  id:           string
  saleId:       string
  tenantId:     string
  method:       string
  amount:       number
  reference?:   string
  cashTendered?: number
  cashChange?:   number
  processedAt:  Date
}

export interface ISaleRepository {
  findById(id: string, tenantId: string): Promise<SaleRecord | null>
  findBySession(sessionId: string, tenantId: string, page: number, limit: number): Promise<SaleRecord[]>
  save(sale: SaleRecord, client?: PoolClient): Promise<void>
  saveItems(items: SaleItemRecord[], client?: PoolClient): Promise<void>
  savePayments(payments: PaymentRecord[], client?: PoolClient): Promise<void>
}
