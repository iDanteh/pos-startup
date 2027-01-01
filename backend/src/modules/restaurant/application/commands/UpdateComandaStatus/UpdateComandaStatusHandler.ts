import { Pool } from 'pg'
import { Result, ok, err } from '../../../../../shared/domain/Result'
import { IComandaRepository } from '../../../domain/repositories/ITableRepository'
import { kdsEvents, KdsEventPayload } from '../../../infrastructure/events/KdsEvents'
import { UpdateComandaStatusCommand } from './UpdateComandaStatusCommand'

export class UpdateComandaStatusHandler {
  constructor(
    private comandaRepo: IComandaRepository,
    private pool:        Pool
  ) {}

  async execute(cmd: UpdateComandaStatusCommand): Promise<Result<void>> {
    // 1. Buscar la comanda para validar que existe y obtener sus datos
    const { rows } = await this.pool.query(
      `SELECT c.id, c.order_id, c.sequence, c.sent_at,
              rt.number::text AS table_number
       FROM comandas c
       LEFT JOIN orders o       ON o.id = c.order_id
       LEFT JOIN restaurant_tables rt ON rt.id = o.table_id
       WHERE c.id = $1 AND c.tenant_id = $2`,
      [cmd.comandaId, cmd.tenantId]
    )
    if (!rows.length) {
      return err({ code: 'COMANDA_NOT_FOUND', message: 'Comanda no encontrada' })
    }
    const row = rows[0]

    // 2. Actualizar estado
    await this.comandaRepo.updateStatus(cmd.comandaId, cmd.tenantId, cmd.status)

    // 3. Notificar KDS (ej: cocina marcó READY → mesero ve la alerta)
    const payload: KdsEventPayload = {
      type:        'COMANDA_STATUS',
      comandaId:   cmd.comandaId,
      orderId:     row.order_id    as string,
      tableNumber: row.table_number as string ?? 'SIN MESA',
      sequence:    row.sequence     as number,
      status:      cmd.status,
      sentAt:      (row.sent_at as Date).toISOString(),
    }
    kdsEvents.emit('comanda', payload)

    return ok(undefined)
  }
}
