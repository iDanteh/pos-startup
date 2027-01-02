import { PoolClient } from 'pg'

// ── Snapshots ──────────────────────────────────────────────────────────────

export interface SaleSnapshot {
  id:             string
  tenantId:       string
  cashSessionId:  string | null
  terminalId:     string | null
  userId:         string
  status:         'OPEN' | 'CLOSED' | 'VOIDED'
  channel:        'POS' | 'ONLINE' | 'DELIVERY'
  subtotal:       number
  taxAmount:      number
  discountAmount: number
  total:          number
  notes:          string | null
  createdAt:      Date
  closedAt:       Date | null
}

export interface SaleItemSnapshot {
  id:             string
  saleId:         string
  productId:      string
  unitPrice:      number
  unitCost:       number   // snapshot del avg_cost al momento de la venta
  quantity:       number
  taxRate:        number
  taxIncluded:    boolean
  discountAmount: number
  subtotal:       number
  taxAmount:      number
  total:          number
  notes:          string | null
}

export interface PaymentSnapshot {
  id:           string
  saleId:       string
  method:       'CASH' | 'CARD_CREDIT' | 'CARD_DEBIT' | 'TRANSFER' | 'QR' | 'VOUCHER'
  amount:       number
  reference:    string | null
  cashTendered: number | null
  cashChange:   number | null
  processedAt:  Date
}

export interface CashSessionSnapshot {
  id:          string
  tenantId:    string
  terminalId:  string
  userId:      string
  status:      'OPEN' | 'CLOSED'
  openingCash: number
  closingCash: number | null
  openedAt:    Date
  closedAt:    Date | null
}

// ── Interfaz del repositorio ───────────────────────────────────────────────

export interface ISaleRepository {
  // Cash sessions
  findOpenSession(tenantId: string, terminalId: string): Promise<CashSessionSnapshot | null>
  findSessionById(id: string, tenantId: string): Promise<CashSessionSnapshot | null>
  saveSession(session: CashSessionSnapshot, client?: PoolClient): Promise<void>
  closeSession(id: string, tenantId: string, closingCash: number, client?: PoolClient): Promise<void>

  // Sales
  findById(id: string, tenantId: string): Promise<SaleSnapshot | null>
  saveSale(sale: SaleSnapshot, client: PoolClient): Promise<void>
  saveItems(items: SaleItemSnapshot[], client: PoolClient): Promise<void>
  savePayments(payments: PaymentSnapshot[], client: PoolClient): Promise<void>
  voidSale(id: string, tenantId: string, client: PoolClient): Promise<void>
}
