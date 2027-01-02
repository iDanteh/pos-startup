export interface AdjustStockCommand {
  tenantId:    string
  userId:      string   // quién hace el ajuste (auditoría)
  productId:   string
  warehouseId: string
  newQuantity: number   // cantidad absoluta deseada
  type?:       'ADJUSTMENT' | 'PURCHASE' | 'INITIAL'   // default: ADJUSTMENT
  unitCost?:   number   // costo unitario (para recalcular promedio ponderado en PURCHASE)
  notes?:      string
}
