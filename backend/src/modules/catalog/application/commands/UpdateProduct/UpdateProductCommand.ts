export interface UpdateProductCommand {
  id:              string
  tenantId:        string
  categoryId?:     string | null
  sku?:            string | null
  barcode?:        string | null
  name?:           string
  description?:    string | null
  unit?:           string
  price?:          number
  cost?:           number
  taxRate?:        number
  taxIncluded?:    boolean
  trackInventory?: boolean
  minStock?:       number | null
  imageUrl?:       string | null
  isActive?:       boolean
}
