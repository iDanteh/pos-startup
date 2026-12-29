// DTOs de entrada y salida para el módulo Inventory

export interface AdjustStockDto {
  productId:   string
  variantId?:  string
  warehouseId: string
  quantity:    number     // positivo o negativo
  reason:      string
  notes?:      string
}

export interface StockLevelResponseDto {
  productId:    string
  productName:  string
  variantId:    string | null
  warehouseId:  string
  warehouseName: string
  quantity:     number
  minStock:     number | null
  belowMinimum: boolean
}

export interface CreatePurchaseOrderDto {
  supplierId:        string
  warehouseId:       string
  expectedDelivery?: string   // ISO date
  notes?:            string
  items: {
    productId:  string
    variantId?: string
    quantity:   number
    unitCost:   number
  }[]
}
