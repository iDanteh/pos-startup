import { Pool                        } from 'pg'
import { Result, ok, err, AppError  } from '../../../../../shared/domain/Result'
import { ISaleRepository            } from '../../../domain/repositories/ISaleRepository'
import { IStockRepository           } from '../../../../inventory/domain/repositories/IStockRepository'
import { UnitOfWork                 } from '../../../../../shared/infrastructure/database/UnitOfWork'
import { VoidSaleCommand            } from './VoidSaleCommand'
import { eventBus                   } from '../../../../../shared/infrastructure/events/EventBus'
import { SaleVoidedEvent            } from '../../../domain/events/SaleVoidedEvent'

export class VoidSaleHandler {
  constructor(
    private saleRepo:  ISaleRepository,
    private stockRepo: IStockRepository,
    private pool:      Pool,
  ) {}

  async execute(cmd: VoidSaleCommand): Promise<Result<void, AppError>> {

    // 1. Cargar la venta
    const sale = await this.saleRepo.findById(cmd.saleId, cmd.tenantId)
    if (!sale) {
      return err({ code: 'SALE_NOT_FOUND', message: 'Venta no encontrada' })
    }
    if (sale.status === 'VOIDED') {
      return err({ code: 'SALE_ALREADY_CLOSED', message: 'La venta ya fue anulada' })
    }

    // 2. Cargar los ítems para revertir el stock y calcular COGS
    const { rows: itemRows } = await this.pool.query(
      `SELECT si.product_id, si.quantity::float,
              si.unit_cost::float AS unit_cost,
              p.track_inventory
       FROM sale_items si
       JOIN products p ON p.id = si.product_id
       WHERE si.sale_id = $1`,
      [cmd.saleId]
    )
    const cogsTotal = Math.round(
      itemRows.reduce((s: number, r: { quantity: number; unit_cost: number }) =>
        s + r.quantity * r.unit_cost, 0) * 100
    ) / 100

    // 3. Obtener el warehouse default del tenant para las reversiones
    const wh = await this.stockRepo.getDefaultWarehouse(cmd.tenantId)
    if (!wh && itemRows.some((r: { track_inventory: boolean }) => r.track_inventory)) {
      return err({ code: 'NOT_FOUND', message: 'No hay almacén por defecto configurado' })
    }

    // 4. Todo en una transacción
    const uow = new UnitOfWork(this.pool)
    try {
      await uow.begin()
      const client = uow.client

      // Marcar la venta como VOIDED
      await this.saleRepo.voidSale(cmd.saleId, cmd.tenantId, client)

      // Revertir el stock de cada ítem (re-ingresamos lo que se descontó)
      for (const item of itemRows) {
        if (!item.track_inventory || !wh) continue

        // Leer el stock actual para calcular el nuevo total
        const level = await this.stockRepo.getLevel(item.product_id, wh.id, cmd.tenantId)
        const currentQty = level?.quantity ?? 0

        await this.stockRepo.adjust(
          {
            tenantId:     cmd.tenantId,
            productId:    item.product_id,
            warehouseId:  wh.id,
            type:         'RETURN',
            newQuantity:  currentQty + item.quantity,
            referenceType: 'SALE',
            referenceId:  cmd.saleId,
            notes:        `Anulación de venta ${cmd.saleId}`,
            createdBy:    cmd.userId,
          },
          client,
        )
      }

      await uow.commit()

      eventBus.publish([new SaleVoidedEvent(cmd.tenantId, {
        saleId:    cmd.saleId,
        userId:    cmd.userId,
        subtotal:  sale.subtotal,
        taxAmount: sale.taxAmount,
        total:     sale.total,
        cogsTotal,
      })]).catch(e => console.error('[VoidSaleHandler] eventBus.publish failed:', e))

      return ok(undefined)

    } catch (error) {
      await uow.rollback()
      console.error('[VoidSaleHandler]', error)
      return err({ code: 'INTERNAL_ERROR', message: 'Error al anular la venta' })
    }
  }
}
