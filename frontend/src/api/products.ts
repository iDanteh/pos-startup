import { apiFetch } from './client'

export interface ProductDto {
  id:             string
  categoryId:     string | null
  sku:            string | null
  barcode:        string | null
  name:           string
  description:    string | null
  unit:           string
  price:          number
  cost:           number
  margin:         number
  taxRate:        number
  taxIncluded:    boolean
  trackInventory: boolean
  minStock:       number | null
  imageUrl:       string | null
  isActive:       boolean
  createdAt:      string
}

export interface CategoryDto {
  id:       string
  name:     string
  isActive: boolean
}

export interface ListProductsResponse {
  items: ProductDto[]
  total: number
  page:  number
  limit: number
}

export function listProducts(params: {
  search?:     string
  categoryId?: string
  page?:       number
  limit?:      number
}) {
  const qs = new URLSearchParams()
  if (params.search)     qs.set('search',     params.search)
  if (params.categoryId) qs.set('categoryId', params.categoryId)
  if (params.page)       qs.set('page',       String(params.page))
  if (params.limit)      qs.set('limit',      String(params.limit))
  return apiFetch<ListProductsResponse>(`/products?${qs}`)
}

export function listCategories() {
  return apiFetch<CategoryDto[]>('/categories')
}

export function createProduct(data: Omit<ProductDto, 'id' | 'margin' | 'createdAt'>) {
  return apiFetch<{ productId: string }>('/products', {
    method: 'POST',
    body:   JSON.stringify(data),
  })
}

export function updateProduct(id: string, data: Partial<ProductDto>) {
  return apiFetch<void>(`/products/${id}`, {
    method: 'PATCH',
    body:   JSON.stringify(data),
  })
}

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

export interface ImportResult {
  imported: number
  skipped:  number
  errors:   { row: number; name: string; message: string }[]
}

export function importProducts(rows: ImportProductRow[]): Promise<ImportResult> {
  return apiFetch('/products/import', {
    method: 'POST',
    body:   JSON.stringify({ rows }),
  })
}
