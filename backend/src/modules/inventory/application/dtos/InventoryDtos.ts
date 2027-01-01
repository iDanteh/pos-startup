// ── Entrada ───────────────────────────────────────────────────────────────

export interface AdjustStockDto {
  productId:   string
  warehouseId: string
  /**
   * Cantidad absoluta después del ajuste (lo que el operador contó físicamente).
   * El sistema calcula el delta = newQuantity - stockActual.
   */
  newQuantity: number
  notes?:      string
}

// ── Salida ────────────────────────────────────────────────────────────────

export interface StockLevelResponseDto {
  productId:     string
  productName:   string
  sku:           string | null
  barcode:       string | null
  warehouseId:   string
  warehouseName: string
  quantity:      number
  minStock:      number | null
  /** true si quantity < minStock (minStock debe ser > 0) */
  belowMinimum:  boolean
  updatedAt:     Date
}

export interface AdjustStockResponseDto {
  productId:    string
  warehouseId:  string
  quantityBefore: number
  quantityAfter:  number
  delta:          number
}
