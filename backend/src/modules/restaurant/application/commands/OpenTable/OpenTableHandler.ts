import { Result, ok, err } from '../../../../../shared/domain/Result'
import { ITableRepository, IOrderRepository } from '../../../domain/repositories/ITableRepository'
import { OpenTableCommand } from './OpenTableCommand'

export interface OpenTableResult {
  orderId:   string
  tableId:   string
  openedAt:  Date
}

export class OpenTableHandler {
  constructor(
    private tableRepo: ITableRepository,
    private orderRepo: IOrderRepository
  ) {}

  async execute(cmd: OpenTableCommand): Promise<Result<OpenTableResult>> {
    // 1. Verificar que la mesa existe y pertenece al tenant
    const table = await this.tableRepo.findById(cmd.tableId, cmd.tenantId)
    if (!table) {
      return err({ code: 'TABLE_NOT_FOUND', message: 'Mesa no encontrada' })
    }

    // 2. Verificar que la mesa está disponible
    if (table.status !== 'AVAILABLE') {
      return err({
        code:    'TABLE_NOT_AVAILABLE',
        message: `La mesa ${table.number} no está disponible (estado: ${table.status})`,
      })
    }

    // 3. Por seguridad — verificar que no haya una orden OPEN para esta mesa
    const existing = await this.orderRepo.findOpenByTable(cmd.tableId, cmd.tenantId)
    if (existing) {
      return err({
        code:    'TABLE_OCCUPIED',
        message: `La mesa ya tiene una orden abierta (${existing.id})`,
      })
    }

    // 4. Crear orden
    const order = await this.orderRepo.create({
      id:         '',               // generado en el repo con gen_random_uuid()
      tenantId:   cmd.tenantId,
      tableId:    cmd.tableId,
      waiterId:   cmd.waiterId,
      status:     'OPEN',
      guestCount: cmd.guestCount,
      notes:      cmd.notes ?? null,
    })

    // 5. Marcar mesa como OCCUPIED + apuntar a la nueva orden
    await this.tableRepo.updateStatus(cmd.tableId, cmd.tenantId, 'OCCUPIED', order.id)

    return ok({ orderId: order.id, tableId: cmd.tableId, openedAt: order.openedAt })
  }
}
