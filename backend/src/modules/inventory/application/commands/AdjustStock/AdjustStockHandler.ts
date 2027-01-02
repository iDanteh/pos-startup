import { Pool                      } from 'pg'
import { Result, ok, err, AppError } from '../../../../../shared/domain/Result'
import { IStockRepository           } from '../../../domain/repositories/IStockRepository'
import { AdjustStockCommand         } from './AdjustStockCommand'
import { AdjustStockResponseDto     } from '../../dtos/InventoryDtos'

export class AdjustStockHandler {
  constructor(
    private stockRepo: IStockRepository,
    private pool:      Pool,
  ) {}

  async execute(
    cmd: AdjustStockCommand,
  ): Promise<Result<AdjustStockResponseDto, AppError>> {

    // 1. Validar que newQuantity no sea negativa
    //    Un inventario físico nunca puede tener -5 unidades.
    if (cmd.newQuantity < 0) {
      return err({ code: 'VALIDATION_ERROR', message: 'La cantidad no puede ser negativa' })
    }

    // 2. Verificar que el producto existe y pertenece al tenant
    const { rows: productRows } = await this.pool.query(
      `SELECT id, track_inventory FROM products
       WHERE id = $1 AND tenant_id = $2 AND is_active = TRUE`,
      [cmd.productId, cmd.tenantId]
    )
    if (!productRows.length) {
      return err({ code: 'NOT_FOUND', message: 'Producto no encontrado' })
    }

    // 3. Verificar que el warehouse existe y pertenece al tenant
    const { rows: whRows } = await this.pool.query(
      `SELECT id FROM warehouses
       WHERE id = $1 AND tenant_id = $2 AND is_active = TRUE`,
      [cmd.warehouseId, cmd.tenantId]
    )
    if (!whRows.length) {
      return err({ code: 'NOT_FOUND', message: 'Almacén no encontrado' })
    }

    // 4. Ejecutar el ajuste atómico
    //    El repositorio hace SELECT FOR UPDATE + UPSERT + INSERT en una tx.
    const movementType = cmd.type ?? 'ADJUSTMENT'
    const { before, after } = await this.stockRepo.adjust({
      tenantId:    cmd.tenantId,
      productId:   cmd.productId,
      warehouseId: cmd.warehouseId,
      type:        movementType,
      newQuantity: cmd.newQuantity,
      unitCost:    cmd.unitCost,
      notes:       cmd.notes,
      createdBy:   cmd.userId,
    })

    // 5. Para entradas de compra: recalcular costo promedio ponderado
    //
    //    Fórmula: avg_nuevo = (qty_antes × avg_antes + qty_entrada × costo_entrada)
    //                         / qty_después
    //
    //    Solo aplicable cuando el stock aumenta (after > before) y se provee unitCost.
    if (movementType === 'PURCHASE' && cmd.unitCost != null && after > before && after > 0) {
      const delta = after - before

      // Leer avg_cost actual antes de actualizarlo
      const { rows: prodRows } = await this.pool.query<{ avg_cost: number }>(
        `SELECT avg_cost::float AS avg_cost FROM products WHERE id = $1`,
        [cmd.productId],
      )
      const oldAvg = prodRows[0]?.avg_cost ?? 0
      const newAvg = Math.round(
        ((before * oldAvg + delta * cmd.unitCost) / after) * 100,
      ) / 100

      await this.pool.query(
        `UPDATE products SET avg_cost = $1, updated_at = NOW() WHERE id = $2`,
        [newAvg, cmd.productId],
      )
    }

    return ok({
      productId:      cmd.productId,
      warehouseId:    cmd.warehouseId,
      quantityBefore: before,
      quantityAfter:  after,
      delta:          after - before,
    })
  }
}
