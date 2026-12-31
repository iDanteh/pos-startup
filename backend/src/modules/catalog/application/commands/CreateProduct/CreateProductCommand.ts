export interface CreateProductCommand {
  tenantId:        string
  categoryId?:     string
  sku?:            string
  barcode?:        string
  name:            string
  description?:    string
  unit:            string
  price:           number
  cost:            number
  taxRate:         number
  taxIncluded:     boolean
  trackInventory:  boolean
  minStock?:       number
  imageUrl?:       string
}
