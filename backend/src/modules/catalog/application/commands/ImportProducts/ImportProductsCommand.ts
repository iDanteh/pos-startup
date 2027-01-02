export interface ImportProductRow {
  name:            string
  barcode?:        string
  price:           number
  cost?:           number
  taxIncluded?:    boolean
  categoryName?:   string
  minStock?:       number
  trackInventory?: boolean
}

export interface ImportProductsCommand {
  tenantId: string
  userId:   string
  rows:     ImportProductRow[]
}
