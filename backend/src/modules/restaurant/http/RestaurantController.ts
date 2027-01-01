import { FastifyRequest, FastifyReply } from 'fastify'
import { Pool                         } from 'pg'
import { TableRepository              } from '../infrastructure/repositories/TableRepository'
import { OrderRepository              } from '../infrastructure/repositories/OrderRepository'
import { ComandaRepository            } from '../infrastructure/repositories/ComandaRepository'
import { OpenTableHandler             } from '../application/commands/OpenTable/OpenTableHandler'
import { AddComandaHandler            } from '../application/commands/AddComanda/AddComandaHandler'
import { UpdateComandaStatusHandler   } from '../application/commands/UpdateComandaStatus/UpdateComandaStatusHandler'
import { CloseOrderHandler            } from '../application/commands/CloseOrder/CloseOrderHandler'
import { ListTablesHandler            } from '../application/queries/ListTables/ListTablesHandler'
import { GetOrderBillHandler          } from '../application/queries/GetOrderBill/GetOrderBillHandler'
import { kdsEvents                    } from '../infrastructure/events/KdsEvents'
import {
  OpenTableSchema,
  AddComandaSchema,
  UpdateComandaStatusSchema,
} from './schemas/restaurantSchemas'

export class RestaurantController {
  private tableRepo:              TableRepository
  private orderRepo:              OrderRepository
  private comandaRepo:            ComandaRepository
  private openTableHdl:              OpenTableHandler
  private addComandaHdl:             AddComandaHandler
  private updateComandaStatusHdl:    UpdateComandaStatusHandler
  private closeOrderHdl:             CloseOrderHandler
  private listTablesHdl:             ListTablesHandler
  private getOrderBillHdl:           GetOrderBillHandler

  constructor(private pool: Pool) {
    this.tableRepo              = new TableRepository(pool)
    this.orderRepo              = new OrderRepository(pool)
    this.comandaRepo            = new ComandaRepository(pool)
    this.openTableHdl           = new OpenTableHandler(this.tableRepo, this.orderRepo)
    this.addComandaHdl          = new AddComandaHandler(this.orderRepo, this.comandaRepo, pool)
    this.updateComandaStatusHdl = new UpdateComandaStatusHandler(this.comandaRepo, pool)
    this.closeOrderHdl          = new CloseOrderHandler(this.orderRepo, this.tableRepo)
    this.listTablesHdl          = new ListTablesHandler(pool)
    this.getOrderBillHdl        = new GetOrderBillHandler(pool)
  }

  // ── GET /tables ───────────────────────────────────────────────────────────
  async getTables(req: FastifyRequest, reply: FastifyReply) {
    if (!await this.isModuleEnabled(req.ctx.tenantId)) {
      return reply.status(403).send({ error: { code: 'MODULE_NOT_ENABLED', message: 'Módulo de mesas no activado' } })
    }
    const tables = await this.listTablesHdl.execute(req.ctx.tenantId)
    return reply.send({ items: tables, total: tables.length })
  }

  // ── GET /zones ────────────────────────────────────────────────────────────
  async getZones(req: FastifyRequest, reply: FastifyReply) {
    if (!await this.isModuleEnabled(req.ctx.tenantId)) {
      return reply.status(403).send({ error: { code: 'MODULE_NOT_ENABLED', message: 'Módulo de mesas no activado' } })
    }
    const zones = await this.tableRepo.listZones(req.ctx.tenantId)
    return reply.send({ items: zones, total: zones.length })
  }

  // ── POST /orders ──────────────────────────────────────────────────────────
  async openOrder(req: FastifyRequest, reply: FastifyReply) {
    if (!await this.isModuleEnabled(req.ctx.tenantId)) {
      return reply.status(403).send({ error: { code: 'MODULE_NOT_ENABLED', message: 'Módulo de mesas no activado' } })
    }
    const body   = OpenTableSchema.parse(req.body)
    const result = await this.openTableHdl.execute({
      tenantId:   req.ctx.tenantId,
      tableId:    body.tableId,
      waiterId:   req.ctx.userId,
      guestCount: body.guestCount,
      notes:      body.notes,
    })
    if (!result.ok) {
      const statusMap: Record<string, number> = {
        TABLE_NOT_FOUND:     404,
        TABLE_NOT_AVAILABLE: 409,
        TABLE_OCCUPIED:      409,
      }
      return reply.status(statusMap[result.error.code] ?? 400).send({ error: result.error })
    }
    return reply.status(201).send(result.value)
  }

  // ── POST /orders/:id/comandas ─────────────────────────────────────────────
  async addComanda(req: FastifyRequest, reply: FastifyReply) {
    const { id } = req.params as { id: string }
    const body   = AddComandaSchema.parse(req.body)
    const result = await this.addComandaHdl.execute({
      tenantId: req.ctx.tenantId,
      orderId:  id,
      items:    body.items,
    })
    if (!result.ok) {
      const statusMap: Record<string, number> = {
        ORDER_NOT_FOUND:      404,
        ORDER_ALREADY_CLOSED: 409,
        PRODUCT_NOT_FOUND:    404,
      }
      return reply.status(statusMap[result.error.code] ?? 400).send({ error: result.error })
    }
    return reply.status(201).send(result.value)
  }

  // ── PATCH /comandas/:id/status ────────────────────────────────────────────
  async updateComandaStatusHandler(req: FastifyRequest, reply: FastifyReply) {
    const { id } = req.params as { id: string }
    const body   = UpdateComandaStatusSchema.parse(req.body)
    const result = await this.updateComandaStatusHdl.execute({
      tenantId:  req.ctx.tenantId,
      comandaId: id,
      status:    body.status,
    })
    if (!result.ok) {
      return reply.status(result.error.code === 'COMANDA_NOT_FOUND' ? 404 : 400)
        .send({ error: result.error })
    }
    return reply.status(204).send()
  }

  // ── GET /orders/:id/bill ──────────────────────────────────────────────────
  async getBill(req: FastifyRequest, reply: FastifyReply) {
    const { id } = req.params as { id: string }
    const bill   = await this.getOrderBillHdl.execute(id, req.ctx.tenantId)
    if (!bill) {
      return reply.status(404).send({ error: { code: 'ORDER_NOT_FOUND', message: 'Orden no encontrada' } })
    }
    return reply.send(bill)
  }

  // ── POST /orders/:id/close ────────────────────────────────────────────────
  async closeOrderHandler(req: FastifyRequest, reply: FastifyReply) {
    const { id } = req.params as { id: string }
    const result = await this.closeOrderHdl.execute({ tenantId: req.ctx.tenantId, orderId: id })
    if (!result.ok) {
      return reply.status(result.error.code === 'ORDER_NOT_FOUND' ? 404 : 409)
        .send({ error: result.error })
    }
    return reply.status(204).send()
  }

  // ── GET /kds (SSE) ────────────────────────────────────────────────────────
  // Server-Sent Events: la pantalla de cocina se conecta y recibe comandas en tiempo real.
  // Se usa reply.raw para manejar la respuesta como un stream; Fastify no cierra la conexión.
  async kdsStream(req: FastifyRequest, reply: FastifyReply) {
    const raw = reply.raw

    raw.setHeader('Content-Type',  'text/event-stream')
    raw.setHeader('Cache-Control', 'no-cache')
    raw.setHeader('Connection',    'keep-alive')
    raw.setHeader('X-Accel-Buffering', 'no')  // deshabilitar buffer en Nginx
    raw.writeHead(200)

    // Enviar comentario inicial para establecer la conexión
    raw.write(': connected\n\n')

    const sendEvent = (data: unknown) => {
      if (!raw.writableEnded) {
        raw.write(`data: ${JSON.stringify(data)}\n\n`)
      }
    }

    // Heartbeat cada 15s para mantener la conexión activa (proxies cierran idle streams)
    const heartbeat = setInterval(() => {
      if (!raw.writableEnded) raw.write(': ping\n\n')
    }, 15_000)

    kdsEvents.on('comanda', sendEvent)

    raw.on('close', () => {
      kdsEvents.off('comanda', sendEvent)
      clearInterval(heartbeat)
    })

    // Mantener la promesa viva hasta que el cliente se desconecte
    await new Promise<void>(resolve => raw.on('close', resolve))
  }

  // ── GET /kds/active ───────────────────────────────────────────────────────
  // Snapshot poll para la pantalla KDS: devuelve todas las comandas activas
  // (PENDING o PREPARING) con sus ítems, ordenadas por sent_at ASC para que
  // la cocina las atienda en orden de llegada.
  async getActiveKds(req: FastifyRequest, reply: FastifyReply) {
    const { rows } = await this.pool.query<{
      comanda_id:   string
      order_id:     string
      status:       string
      sequence:     number
      sent_at:      string
      table_number: string | null
      items:        Array<{
        productId:   string
        productName: string
        quantity:    number
        modifiers:   unknown
        notes:       string | null
        status:      string
      }>
    }>(
      `SELECT c.id AS comanda_id, c.order_id, c.status, c.sequence, c.sent_at,
              rt.number::text AS table_number,
              json_agg(json_build_object(
                'productId',   ci.product_id,
                'productName', p.name,
                'quantity',    ci.quantity,
                'modifiers',   ci.modifiers,
                'notes',       ci.notes,
                'status',      ci.status
              ) ORDER BY ci.created_at) AS items
       FROM comandas c
       JOIN orders o ON o.id = c.order_id
       LEFT JOIN restaurant_tables rt ON rt.id = o.table_id
       JOIN comanda_items ci ON ci.comanda_id = c.id
       JOIN products p ON p.id = ci.product_id
       WHERE c.tenant_id = $1
         AND c.status IN ('PENDING', 'PREPARING')
       GROUP BY c.id, c.order_id, c.status, c.sequence, c.sent_at, rt.number
       ORDER BY c.sent_at ASC`,
      [req.ctx.tenantId]
    )

    const items = rows.map(r => ({
      comandaId:   r.comanda_id,
      orderId:     r.order_id,
      tableNumber: r.table_number,
      sequence:    r.sequence,
      status:      r.status,
      items:       r.items,
      sentAt:      r.sent_at,
    }))

    return reply.send({ items })
  }

  // ── Utilidad privada ──────────────────────────────────────────────────────
  private async isModuleEnabled(tenantId: string): Promise<boolean> {
    const { rows } = await this.pool.query(
      `SELECT (modules @> '["TABLES"]'::jsonb) AS enabled
       FROM tenant_configs WHERE tenant_id = $1`,
      [tenantId]
    )
    return rows[0]?.enabled ?? false
  }
}
