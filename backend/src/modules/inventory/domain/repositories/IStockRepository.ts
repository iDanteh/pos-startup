// CONTRATO — Inventory Module
// Implementar en: src/modules/inventory/infrastructure/repositories/StockRepository.ts

import { PoolClient } from 'pg'

export interface StockLevel {
  productId:   string
  variantId:   string | null
  warehouseId: string
  quantity:    number
}

export interface StockMovementRecord {
  productId:      string
  variantId:      string | null
  warehouseId:    string
  type:           'PURCHASE' | 'SALE' | 'ADJUSTMENT' | 'TRANSFER' | 'RETURN' | 'WASTE' | 'INITIAL'
  quantity:       number    // positivo=entrada, negativo=salida
  quantityBefore: number
  quantityAfter:  number
  unitCost?:      number
  referenceType?: string
  referenceId?:   string
  notes?:         string
  createdBy:      string
}

export interface IStockRepository {
  // Nivel actual
  getLevel(productId: string, warehouseId: string, tenantId: string): Promise<StockLevel | null>
  getLevelsByProduct(productId: string, tenantId: string): Promise<StockLevel[]>

  // Ajuste de cantidad — siempre deja rastro en stock_movements
  // client se pasa cuando se llama dentro de una transacción (ej: cierre de venta)
  adjustQuantity(
    tenantId:    string,
    movement:    StockMovementRecord,
    client?:     PoolClient
  ): Promise<void>

  // Historial
  getMovements(productId: string, tenantId: string, limit?: number): Promise<StockMovementRecord[]>
}
