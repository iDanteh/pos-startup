export interface AdjustStockCommand {
  tenantId:    string
  userId:      string   // quién hace el ajuste (auditoría)
  productId:   string
  warehouseId: string
  newQuantity: number   // cantidad absoluta deseada
  notes?:      string
}
