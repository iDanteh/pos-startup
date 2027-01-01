import { Result, ok, err } from '../../../../../shared/domain/Result'
import { IOrderRepository, ITableRepository } from '../../../domain/repositories/ITableRepository'
import { CloseOrderCommand } from './CloseOrderCommand'

export class CloseOrderHandler {
  constructor(
    private orderRepo: IOrderRepository,
    private tableRepo: ITableRepository
  ) {}

  async execute(cmd: CloseOrderCommand): Promise<Result<void>> {
    // 1. Verificar que la orden existe
    const order = await this.orderRepo.findById(cmd.orderId, cmd.tenantId)
    if (!order) {
      return err({ code: 'ORDER_NOT_FOUND', message: 'Orden no encontrada' })
    }
    if (order.status !== 'OPEN') {
      return err({ code: 'ORDER_ALREADY_CLOSED', message: 'La orden ya está cerrada o cancelada' })
    }

    // 2. Cerrar la orden
    await this.orderRepo.updateStatus(cmd.orderId, cmd.tenantId, 'CLOSED')

    // 3. Liberar la mesa si la orden estaba asociada a una
    if (order.tableId) {
      await this.tableRepo.updateStatus(
        order.tableId,
        cmd.tenantId,
        'AVAILABLE',
        null   // limpiar current_order_id
      )
    }

    return ok(undefined)
  }
}
