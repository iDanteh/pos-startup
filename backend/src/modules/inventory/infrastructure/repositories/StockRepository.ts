import { Pool, PoolClient                                           } from 'pg'
import {
  IStockRepository,
  StockLevel,
  StockMovementRecord,
  WarehouseSnapshot,
  AdjustStockParams,
} from '../../domain/repositories/IStockRepository'

export class StockRepository implements IStockRepository {
  constructor(private pool: Pool) {}

  // ── Consultas ──────────────────────────────────────────────────────────

  async getLevel(productId: string, warehouseId: string, tenantId: string): Promise<StockLevel | null> {
    const { rows } = await this.pool.query(
      `SELECT se.product_id, se.warehouse_id, se.quantity::float AS quantity
       FROM stock_entries se
       JOIN products p ON p.id = se.product_id
       WHERE se.product_id = $1 AND se.warehouse_id = $2 AND p.tenant_id = $3`,
      [productId, warehouseId, tenantId]
    )
    if (!rows.length) return null
    return { productId: rows[0].product_id, warehouseId: rows[0].warehouse_id, quantity: rows[0].quantity }
  }

  async listLevels(tenantId: string, warehouseId?: string): Promise<StockLevel[]> {
    const params: unknown[] = [tenantId]
    let warehouseFilter = ''
    if (warehouseId) {
      params.push(warehouseId)
      warehouseFilter = `AND se.warehouse_id = $${params.length}`
    }

    const { rows } = await this.pool.query(
      `SELECT se.product_id, se.warehouse_id, se.quantity::float AS quantity
       FROM stock_entries se
       JOIN products p ON p.id = se.product_id
       WHERE p.tenant_id = $1 ${warehouseFilter}`,
      params
    )
    return rows.map(r => ({ productId: r.product_id, warehouseId: r.warehouse_id, quantity: r.quantity }))
  }

  async getMovements(productId: string, tenantId: string, limit = 50): Promise<StockMovementRecord[]> {
    const { rows } = await this.pool.query(
      `SELECT id, product_id, warehouse_id, type, quantity::float,
              quantity_before::float, quantity_after::float,
              unit_cost::float, reference_type, reference_id,
              notes, created_by, created_at
       FROM stock_movements
       WHERE product_id = $1 AND tenant_id = $2
       ORDER BY created_at DESC
       LIMIT $3`,
      [productId, tenantId, limit]
    )
    return rows.map(r => ({
      id:             r.id,
      productId:      r.product_id,
      warehouseId:    r.warehouse_id,
      type:           r.type,
      quantity:       r.quantity,
      quantityBefore: r.quantity_before,
      quantityAfter:  r.quantity_after,
      unitCost:       r.unit_cost        ?? undefined,
      referenceType:  r.reference_type   ?? undefined,
      referenceId:    r.reference_id     ?? undefined,
      notes:          r.notes            ?? undefined,
      createdBy:      r.created_by       ?? undefined,
      createdAt:      r.created_at,
    }))
  }

  // ── Almacenes ──────────────────────────────────────────────────────────

  async listWarehouses(tenantId: string): Promise<WarehouseSnapshot[]> {
    const { rows } = await this.pool.query(
      `SELECT id, tenant_id, name, is_default, is_active, created_at
       FROM warehouses
       WHERE tenant_id = $1 AND is_active = TRUE
       ORDER BY is_default DESC, name ASC`,
      [tenantId]
    )
    return rows.map(r => ({
      id:        r.id,
      tenantId:  r.tenant_id,
      name:      r.name,
      isDefault: r.is_default,
      isActive:  r.is_active,
      createdAt: r.created_at,
    }))
  }

  async getDefaultWarehouse(tenantId: string): Promise<WarehouseSnapshot | null> {
    const { rows } = await this.pool.query(
      `SELECT id, tenant_id, name, is_default, is_active, created_at
       FROM warehouses
       WHERE tenant_id = $1 AND is_default = TRUE AND is_active = TRUE
       LIMIT 1`,
      [tenantId]
    )
    if (!rows.length) return null
    const r = rows[0]
    return { id: r.id, tenantId: r.tenant_id, name: r.name, isDefault: r.is_default, isActive: r.is_active, createdAt: r.created_at }
  }

  // ── Ajuste atómico ─────────────────────────────────────────────────────

  /**
   * Por qué SELECT ... FOR UPDATE:
   *   Si dos peticiones llegan simultáneamente al mismo producto/almacén,
   *   ambas leerían el mismo quantity_before y ambas calcularían mal el delta.
   *   FOR UPDATE bloquea la fila hasta que la transacción termina, serializando
   *   los ajustes y garantizando que quantity_before sea siempre exacto.
   *
   * Si se pasa `client`, la operación participa en la transacción del llamador
   * (ej: el módulo Sales llama aquí cuando cierra una venta).
   * Si no, abrimos nuestra propia transacción.
   */
  async adjust(params: AdjustStockParams, client?: PoolClient): Promise<{ before: number; after: number }> {
    const useExternalTx = client != null
    const c = client ?? await this.pool.connect()

    try {
      if (!useExternalTx) await c.query('BEGIN')

      // 1. Leer nivel actual con bloqueo de fila
      const { rows } = await c.query(
        `SELECT quantity::float AS quantity
         FROM stock_entries
         WHERE product_id = $1 AND warehouse_id = $2
         FOR UPDATE`,
        [params.productId, params.warehouseId]
      )
      const before = rows.length ? (rows[0].quantity as number) : 0
      const after  = params.newQuantity

      // 2. Upsert del nivel actual
      await c.query(
        `INSERT INTO stock_entries (product_id, warehouse_id, quantity, updated_at)
         VALUES ($1, $2, $3, NOW())
         ON CONFLICT (product_id, warehouse_id) DO UPDATE
           SET quantity   = EXCLUDED.quantity,
               updated_at = NOW()`,
        [params.productId, params.warehouseId, after]
      )

      // 3. Insertar movimiento (append-only — nunca se modifica)
      await c.query(
        `INSERT INTO stock_movements
           (tenant_id, product_id, warehouse_id, type,
            quantity, quantity_before, quantity_after,
            unit_cost, reference_type, reference_id,
            notes, created_by, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,NOW())`,
        [
          params.tenantId,
          params.productId,
          params.warehouseId,
          params.type,
          after - before,          // delta (positivo o negativo)
          before,
          after,
          params.unitCost      ?? null,
          params.referenceType ?? null,
          params.referenceId   ?? null,
          params.notes         ?? null,
          params.createdBy     ?? null,
        ]
      )

      if (!useExternalTx) await c.query('COMMIT')

      return { before, after }

    } catch (error) {
      if (!useExternalTx) await c.query('ROLLBACK')
      throw error
    } finally {
      // Solo liberamos la conexión si la abrimos nosotros
      if (!useExternalTx) (c as PoolClient).release()
    }
  }
}
