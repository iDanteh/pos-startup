// DTOs de entrada y salida para el módulo Catalog

// ── Productos — Entrada ───────────────────────────────────────
export interface CreateProductDto {
  categoryId?:     string
  sku?:            string
  barcode?:        string
  name:            string
  description?:    string
  unit:            'PIECE' | 'KG' | 'GRAM' | 'LITER' | 'ML' | 'BOX' | 'PACK'
  price:           number
  cost:            number
  taxRate?:        number    // default: 0.16
  taxIncluded?:    boolean   // default: true
  trackInventory?: boolean   // default: true
  minStock?:       number
  imageUrl?:       string
}

export interface UpdateProductDto extends Partial<CreateProductDto> {
  isActive?: boolean
}

// ── Productos — Salida ────────────────────────────────────────
export interface ProductResponseDto {
  id:             string
  categoryId:     string | null
  sku:            string | null
  barcode:        string | null
  name:           string
  description:    string | null
  unit:           string
  price:          number
  cost:           number
  margin:         number    // (price - cost) / price * 100
  taxRate:        number
  taxIncluded:    boolean
  trackInventory: boolean
  minStock:       number | null
  imageUrl:       string | null
  isActive:       boolean
  createdAt:      string
}

// ── Categorías — Entrada ──────────────────────────────────────
export interface CreateCategoryDto {
  name:       string
  parentId?:  string
  sortOrder?: number
}

// ── Categorías — Salida ───────────────────────────────────────
export interface CategoryResponseDto {
  id:        string
  parentId:  string | null
  name:      string
  sortOrder: number
}
