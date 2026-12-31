// CONTRATO — Catalog Module

export interface ProductSnapshot {
  id:             string
  tenantId:       string
  categoryId:     string | null
  sku:            string | null
  barcode:        string | null
  name:           string
  description:    string | null
  unit:           string
  price:          number
  cost:           number
  taxRate:        number
  taxIncluded:    boolean
  trackInventory: boolean
  minStock:       number | null
  imageUrl:       string | null
  isActive:       boolean
  createdAt:      Date
  updatedAt:      Date
}

export interface CategorySnapshot {
  id:        string
  tenantId:  string
  parentId:  string | null
  name:      string
  sortOrder: number
  isActive:  boolean
}

export interface IProductRepository {
  findById(id: string, tenantId: string): Promise<ProductSnapshot | null>
  findByBarcode(barcode: string, tenantId: string): Promise<ProductSnapshot | null>
  findByCategory(categoryId: string, tenantId: string): Promise<ProductSnapshot[]>
  search(query: string, tenantId: string, limit?: number): Promise<ProductSnapshot[]>
  save(product: ProductSnapshot): Promise<void>
  softDelete(id: string, tenantId: string): Promise<void>
}

export interface ICategoryRepository {
  findAll(tenantId: string): Promise<CategorySnapshot[]>
  findById(id: string, tenantId: string): Promise<CategorySnapshot | null>
  save(category: CategorySnapshot): Promise<void>
}
