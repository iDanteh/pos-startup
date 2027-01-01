import { apiFetch } from './client'

export interface StockLevelDto {
  productId:     string
  productName:   string
  sku:           string | null
  barcode:       string | null
  warehouseId:   string
  warehouseName: string
  quantity:      number
  minStock:      number | null
  belowMinimum:  boolean
  updatedAt:     string | null
}

export interface WarehouseDto {
  id:        string
  name:      string
  isDefault: boolean
  isActive:  boolean
}

export function listStock(warehouseId?: string, belowMinOnly?: boolean) {
  const qs = new URLSearchParams()
  if (warehouseId)  qs.set('warehouseId',  warehouseId)
  if (belowMinOnly) qs.set('belowMinOnly', 'true')
  return apiFetch<{ items: StockLevelDto[]; total: number }>(`/inventory?${qs}`)
}

export function listWarehouses() {
  return apiFetch<WarehouseDto[]>('/inventory/warehouses')
}

export function adjustStock(payload: {
  productId:   string
  warehouseId: string
  newQuantity: number
  notes?:      string
}) {
  return apiFetch<{ quantityBefore: number; quantityAfter: number; delta: number }>(
    '/inventory/adjust',
    { method: 'POST', body: JSON.stringify(payload) },
  )
}
