export interface SaleItemInput {
  productId:      string
  quantity:       number
  discountType?:  'PERCENTAGE' | 'FIXED'
  discountValue?: number
  notes?:         string
}

export interface PaymentInput {
  method:        'CASH' | 'CARD_CREDIT' | 'CARD_DEBIT' | 'TRANSFER' | 'QR' | 'VOUCHER'
  amount:        number
  cashTendered?: number
  reference?:    string
}

export interface CreateSaleCommand {
  tenantId:      string
  userId:        string
  cashSessionId: string
  items:         SaleItemInput[]
  payments:      PaymentInput[]
  notes?:        string
}
