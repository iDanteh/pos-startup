// CONTRATO — Catalog Module
// Implementar en: src/modules/catalog/infrastructure/repositories/ProductRepository.ts

export interface ProductSnapshot {
  id:          string
  tenantId:    string
  name:        string
  sku:         string | null
  barcode:     string | null
  price:       number          // decimal
  cost:        number          // decimal
  taxRate:     number          // 0.16
  taxIncluded: boolean
  unit:        string
  trackInventory: boolean
  isActive:    boolean
}

export interface IProductRepository {
  findById(id: string, tenantId: string): Promise<ProductSnapshot | null>
  findByBarcode(barcode: string, tenantId: string): Promise<ProductSnapshot | null>
  findByCategory(categoryId: string, tenantId: string): Promise<ProductSnapshot[]>
  search(query: string, tenantId: string, limit?: number): Promise<ProductSnapshot[]>
  save(product: ProductSnapshot): Promise<void>
  softDelete(id: string, tenantId: string): Promise<void>
}
