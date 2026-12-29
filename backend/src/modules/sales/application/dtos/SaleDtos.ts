// DTOs de entrada y salida para el módulo Sales

// ── Entrada ──────────────────────────────────────────────────
export interface CreateSaleDto {
  customerId?: string
  tableId?:    string
  channel?:    'POS' | 'ONLINE' | 'DELIVERY'
  items: {
    productId:   string
    variantId?:  string
    quantity:    number
    modifiers?:  { modifierOptionId: string }[]
    // Si el cajero aplica descuento por ítem
    discountType?:  'PERCENTAGE' | 'FIXED'
    discountValue?: number
  }[]
  payments: {
    method:        'CASH' | 'CARD_CREDIT' | 'CARD_DEBIT' | 'TRANSFER' | 'QR' | 'VOUCHER'
    amount:        number
    cashTendered?: number  // Solo para CASH — para calcular el cambio
    reference?:    string
  }[]
  notes?: string
}

export interface OpenCashSessionDto {
  terminalId:   string
  openingCash:  number
}

export interface CloseCashSessionDto {
  closingCash: number
}

// ── Salida ───────────────────────────────────────────────────
export interface SaleResponseDto {
  id:             string
  status:         string
  subtotal:       number
  taxAmount:      number
  discountAmount: number
  total:          number
  cashierName:    string
  customerName:   string | null
  itemCount:      number
  payments:       { method: string; amount: number }[]
  createdAt:      string
}

export interface CashSessionResponseDto {
  id:            string
  terminalId:    string
  terminalName:  string
  status:        'OPEN' | 'CLOSED'
  openingCash:   number
  salesCount:    number
  salesTotal:    number
  cashTotal:     number
  cardTotal:     number
  openedAt:      string
  closedAt:      string | null
}
