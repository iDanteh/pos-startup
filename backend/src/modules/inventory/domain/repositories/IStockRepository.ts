import { PoolClient } from 'pg'

// ── Snapshots (tipos planos — no entidades de dominio) ──────────────────────
export interface StockLevel {
  productId:   string
  warehouseId: string
  quantity:    number
}

export interface WarehouseSnapshot {
  id:        string
  tenantId:  string
  name:      string
  isDefault: boolean
  isActive:  boolean
  createdAt: Date
}

export interface StockMovementRecord {
  id?:            string
  productId:      string
  warehouseId:    string
  type:           'PURCHASE' | 'SALE' | 'ADJUSTMENT' | 'TRANSFER' | 'RETURN' | 'WASTE' | 'INITIAL'
  quantity:       number    // delta: positivo = entrada, negativo = salida
  quantityBefore: number
  quantityAfter:  number
  unitCost?:      number
  referenceType?: string
  referenceId?:   string
  notes?:         string
  createdBy?:     string
  createdAt?:     Date
}

// ── Parámetros para un ajuste atómico ─────────────────────────────────────
export interface AdjustStockParams {
  tenantId:    string
  productId:   string
  warehouseId: string
  type:        StockMovementRecord['type']
  /**
   * newQuantity: cantidad absoluta deseada.
   * El repositorio calcula el delta = newQuantity - current.
   * Por qué absoluta y no delta: en un POS el operador hace un conteo físico
   * y anota "hay 15 unidades", no "+3" ni "-2". Menos propenso a error humano.
   */
  newQuantity: number
  unitCost?:   number
  referenceType?: string
  referenceId?:   string
  notes?:      string
  createdBy?:  string
}

// ── Interfaz del repositorio ───────────────────────────────────────────────
export interface IStockRepository {
  // ── Consultas ─────────────────────────────────────────────
  getLevel(productId: string, warehouseId: string, tenantId: string): Promise<StockLevel | null>
  listLevels(tenantId: string, warehouseId?: string): Promise<StockLevel[]>
  getMovements(productId: string, tenantId: string, limit?: number): Promise<StockMovementRecord[]>

  // ── Almacenes ─────────────────────────────────────────────
  listWarehouses(tenantId: string): Promise<WarehouseSnapshot[]>
  getDefaultWarehouse(tenantId: string): Promise<WarehouseSnapshot | null>

  // ── Mutaciones ────────────────────────────────────────────
  /**
   * Ajuste atómico con auditoría.
   *
   * Internamente:
   *   1. SELECT ... FOR UPDATE en stock_entries (bloquea la fila para evitar race conditions)
   *   2. Calcula delta = newQuantity - current
   *   3. UPSERT stock_entries con la nueva cantidad
   *   4. INSERT en stock_movements (append-only, nunca se modifica)
   *
   * El parámetro `client` es opcional: si se pasa, la operación participa
   * en la transacción existente (ej: cierre de venta en Sales).
   * Si no se pasa, la función abre y cierra su propia transacción.
   */
  adjust(params: AdjustStockParams, client?: PoolClient): Promise<{ before: number; after: number }>
}
