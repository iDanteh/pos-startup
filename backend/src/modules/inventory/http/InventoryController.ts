import { FastifyRequest, FastifyReply } from 'fastify'
import { Pool                         } from 'pg'
import { StockRepository              } from '../infrastructure/repositories/StockRepository'
import { AdjustStockHandler           } from '../application/commands/AdjustStock/AdjustStockHandler'
import { ListStockLevelsHandler       } from '../application/queries/ListStockLevels/ListStockLevelsHandler'
import { AdjustStockSchema, ListStockSchema } from './schemas/inventorySchemas'

export class InventoryController {
  private stockRepo:       StockRepository
  private adjustStock:     AdjustStockHandler
  private listStockLevels: ListStockLevelsHandler

  constructor(pool: Pool) {
    this.stockRepo       = new StockRepository(pool)
    this.adjustStock     = new AdjustStockHandler(this.stockRepo, pool)
    this.listStockLevels = new ListStockLevelsHandler(pool)
  }

  // ── GET /inventory ────────────────────────────────────────
  async list(req: FastifyRequest, reply: FastifyReply) {
    const qs = ListStockSchema.parse(req.query)
    const items = await this.listStockLevels.execute({
      tenantId:     req.ctx.tenantId,
      warehouseId:  qs.warehouseId,
      belowMinOnly: qs.belowMinOnly,
    })
    return reply.send({ items, total: items.length })
  }

  // ── POST /inventory/adjust ────────────────────────────────
  async adjust(req: FastifyRequest, reply: FastifyReply) {
    const body   = AdjustStockSchema.parse(req.body)
    const result = await this.adjustStock.execute({
      tenantId:    req.ctx.tenantId,
      userId:      req.ctx.userId,
      productId:   body.productId,
      warehouseId: body.warehouseId,
      newQuantity: body.newQuantity,
      type:        body.type,
      unitCost:    body.unitCost,
      notes:       body.notes,
    })

    if (!result.ok) {
      const status = result.error.code === 'NOT_FOUND' ? 404 : 400
      return reply.status(status).send({ error: result.error })
    }

    return reply.status(200).send(result.value)
  }

  // ── GET /inventory/warehouses ─────────────────────────────
  async listWarehouses(req: FastifyRequest, reply: FastifyReply) {
    const warehouses = await this.stockRepo.listWarehouses(req.ctx.tenantId)
    return reply.send(warehouses)
  }
}
