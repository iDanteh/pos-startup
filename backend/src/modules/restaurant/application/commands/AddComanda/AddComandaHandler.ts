import { Pool } from 'pg'
import { Result, ok, err } from '../../../../../shared/domain/Result'
import { IOrderRepository, IComandaRepository } from '../../../domain/repositories/ITableRepository'
import { kdsEvents, KdsEventPayload } from '../../../infrastructure/events/KdsEvents'
import { AddComandaCommand } from './AddComandaCommand'

export interface AddComandaResult {
  comandaId: string
  sequence:  number
}

export class AddComandaHandler {
  constructor(
    private orderRepo:   IOrderRepository,
    private comandaRepo: IComandaRepository,
    private pool:        Pool
  ) {}

  async execute(cmd: AddComandaCommand): Promise<Result<AddComandaResult>> {
    // 1. Verificar que la orden existe y está OPEN
    const order = await this.orderRepo.findById(cmd.orderId, cmd.tenantId)
    if (!order) {
      return err({ code: 'ORDER_NOT_FOUND', message: 'Orden no encontrada' })
    }
    if (order.status !== 'OPEN') {
      return err({ code: 'ORDER_ALREADY_CLOSED', message: 'La orden ya está cerrada' })
    }

    // 2. Resolver nombres de productos (query directo al pool — no importamos Catalog)
    const productIds = cmd.items.map(i => i.productId)
    const { rows: products } = await this.pool.query(
      `SELECT id, name FROM products
       WHERE id = ANY($1) AND tenant_id = $2 AND is_active = TRUE`,
      [productIds, cmd.tenantId]
    )
    const productMap = new Map(products.map((p: { id: string; name: string }) => [p.id, p.name]))

    // Verificar que todos los productos existen
    for (const item of cmd.items) {
      if (!productMap.has(item.productId)) {
        return err({ code: 'PRODUCT_NOT_FOUND', message: `Producto ${item.productId} no encontrado` })
      }
    }

    // 3. Calcular siguiente número de secuencia
    const sequence = await this.comandaRepo.nextSequence(cmd.orderId)

    // 4. Guardar comanda + items en una transacción
    const comanda = await this.comandaRepo.create(
      {
        id:       '',
        tenantId: cmd.tenantId,
        orderId:  cmd.orderId,
        status:   'PENDING',
        sequence,
      },
      cmd.items.map(i => ({
        comandaId: '',
        productId: i.productId,
        quantity:  i.quantity,
        modifiers: i.modifiers ?? [],
        notes:     i.notes ?? null,
        status:    'PENDING' as const,
      }))
    )

    // 5. Emitir evento KDS para que la pantalla de cocina se actualice
    const payload: KdsEventPayload = {
      type:        'COMANDA_NEW',
      comandaId:   comanda.id,
      orderId:     cmd.orderId,
      tableNumber: order.tableId ?? 'SIN MESA',
      sequence,
      status:      'PENDING',
      items: cmd.items.map(i => ({
        productName: productMap.get(i.productId) ?? i.productId,
        quantity:    i.quantity,
        modifiers:   (i.modifiers ?? []).map(m => m.name),
        notes:       i.notes ?? null,
        status:      'PENDING',
      })),
      sentAt: comanda.sentAt.toISOString(),
    }
    kdsEvents.emit('comanda', payload)

    return ok({ comandaId: comanda.id, sequence })
  }
}
