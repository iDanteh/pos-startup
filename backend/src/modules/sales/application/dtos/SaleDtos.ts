// ── Entrada ────────────────────────────────────────────────────────────────

export interface OpenCashSessionDto {
  terminalId:  string
  openingCash: number
}

export interface CloseCashSessionDto {
  closingCash: number
}

export interface SaleItemInputDto {
  productId:      string
  quantity:       number
  discountType?:  'PERCENTAGE' | 'FIXED'
  discountValue?: number
  notes?:         string
}

export interface PaymentInputDto {
  method:        'CASH' | 'CARD_CREDIT' | 'CARD_DEBIT' | 'TRANSFER' | 'QR' | 'VOUCHER'
  amount:        number
  /** Solo para CASH — para que el sistema calcule el cambio */
  cashTendered?: number
  reference?:    string
}

export interface CreateSaleDto {
  cashSessionId: string
  items:         SaleItemInputDto[]
  payments:      PaymentInputDto[]
  notes?:        string
}

// ── Salida ─────────────────────────────────────────────────────────────────

export interface SaleLineResponseDto {
  productId:      string
  productName:    string
  quantity:       number
  unitPrice:      number
  discountAmount: number
  subtotal:       number
  taxAmount:      number
  total:          number
}

export interface SaleResponseDto {
  id:             string
  status:         'OPEN' | 'CLOSED' | 'VOIDED'
  cashSessionId:  string | null
  terminalId:     string | null
  subtotal:       number
  taxAmount:      number
  discountAmount: number
  total:          number
  cashierName:    string
  notes:          string | null
  items:          SaleLineResponseDto[]
  payments:       { method: string; amount: number; cashChange: number | null }[]
  createdAt:      string
  closedAt:       string | null
}

export interface CashSessionResponseDto {
  id:          string
  terminalId:  string
  status:      'OPEN' | 'CLOSED'
  openingCash: number
  closingCash: number | null
  salesCount:  number
  salesTotal:  number
  cashTotal:   number
  cardTotal:   number
  openedAt:    string
  closedAt:    string | null
}
