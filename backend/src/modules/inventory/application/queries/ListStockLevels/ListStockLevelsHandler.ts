import { Pool                   } from 'pg'
import { StockLevelResponseDto  } from '../../dtos/InventoryDtos'

export interface ListStockLevelsQuery {
  tenantId:     string
  warehouseId?: string
  belowMinOnly?: boolean   // filtrar solo los que están bajo el mínimo
}

/**
 * Por qué esta query va directo a la DB (CQRS):
 *   Las lecturas no necesitan pasar por entidades de dominio. Con un JOIN
 *   obtenemos todos los campos de la UI en una sola round-trip a la DB,
 *   más eficiente que cargar snapshots y mapearlos a DTOs en memoria.
 */
export class ListStockLevelsHandler {
  constructor(private pool: Pool) {}

  async execute(query: ListStockLevelsQuery): Promise<StockLevelResponseDto[]> {
    const conditions: string[] = ['p.tenant_id = $1', 'p.is_active = TRUE', 'p.track_inventory = TRUE']
    const params: unknown[]    = [query.tenantId]

    if (query.warehouseId) {
      params.push(query.warehouseId)
      conditions.push(`se.warehouse_id = $${params.length}`)
    }

    const where = conditions.join(' AND ')

    const { rows } = await this.pool.query(
      `SELECT
         p.id            AS product_id,
         p.name          AS product_name,
         p.sku,
         p.barcode,
         p.min_stock::float,
         w.id            AS warehouse_id,
         w.name          AS warehouse_name,
         COALESCE(se.quantity, 0)::float AS quantity,
         se.updated_at
       FROM products p
       CROSS JOIN warehouses w
       LEFT JOIN stock_entries se
         ON se.product_id = p.id AND se.warehouse_id = w.id
       WHERE ${where}
         AND w.tenant_id = $1 AND w.is_active = TRUE
       ORDER BY p.name ASC, w.name ASC`,
      params
    )

    const items: StockLevelResponseDto[] = rows.map(r => ({
      productId:     r.product_id,
      productName:   r.product_name,
      sku:           r.sku           ?? null,
      barcode:       r.barcode       ?? null,
      warehouseId:   r.warehouse_id,
      warehouseName: r.warehouse_name,
      quantity:      r.quantity,
      minStock:      r.min_stock     ?? null,
      belowMinimum:  r.min_stock != null && r.min_stock > 0 && r.quantity < r.min_stock,
      updatedAt:     r.updated_at,
    }))

    // Filtro en memoria de "bajo mínimo" — el CROSS JOIN ya trae todos los productos,
    // filtrar en SQL con HAVING sería más complejo dado el COALESCE(se.quantity, 0).
    if (query.belowMinOnly) {
      return items.filter(i => i.belowMinimum)
    }

    return items
  }
}
