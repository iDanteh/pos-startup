import { FastifyRequest, FastifyReply       } from 'fastify'
import { Pool                               } from 'pg'
import { SaleRepository                     } from '../infrastructure/repositories/SaleRepository'
import { StockRepository                    } from '../../inventory/infrastructure/repositories/StockRepository'
import { OpenCashSessionHandler             } from '../application/commands/OpenCashSession/OpenCashSessionHandler'
import { CloseCashSessionHandler            } from '../application/commands/CloseCashSession/CloseCashSessionHandler'
import { CreateSaleHandler                  } from '../application/commands/CreateSale/CreateSaleHandler'
import { VoidSaleHandler                    } from '../application/commands/VoidSale/VoidSaleHandler'
import { GetSaleHandler                     } from '../application/queries/GetSale/GetSaleHandler'
import { ListSalesHandler                   } from '../application/queries/ListSales/ListSalesHandler'
import { GetCurrentSessionHandler           } from '../application/queries/GetCurrentSession/GetCurrentSessionHandler'
import {
  OpenSessionSchema,
  CloseSessionSchema,
  CreateSaleSchema,
  ListSalesSchema,
  CurrentSessionSchema,
} from './schemas/salesSchemas'

export class SalesController {
  private saleRepo:           SaleRepository
  private stockRepo:          StockRepository
  private openSession:        OpenCashSessionHandler
  private closeSession:       CloseCashSessionHandler
  private createSale:         CreateSaleHandler
  private voidSale:           VoidSaleHandler
  private getSale:            GetSaleHandler
  private listSales:          ListSalesHandler
  private getCurrentSession:  GetCurrentSessionHandler

  constructor(pool: Pool) {
    this.saleRepo          = new SaleRepository(pool)
    this.stockRepo         = new StockRepository(pool)
    this.openSession       = new OpenCashSessionHandler(this.saleRepo)
    this.closeSession      = new CloseCashSessionHandler(this.saleRepo)
    this.createSale        = new CreateSaleHandler(this.saleRepo, this.stockRepo, pool)
    this.voidSale          = new VoidSaleHandler(this.saleRepo, this.stockRepo, pool)
    this.getSale           = new GetSaleHandler(pool)
    this.listSales         = new ListSalesHandler(pool)
    this.getCurrentSession = new GetCurrentSessionHandler(pool)
  }

  // ── POST /cash-sessions ───────────────────────────────────────────────
  async openCashSession(req: FastifyRequest, reply: FastifyReply) {
    const body   = OpenSessionSchema.parse(req.body)
    const result = await this.openSession.execute({
      tenantId:    req.ctx.tenantId,
      userId:      req.ctx.userId,
      terminalId:  body.terminalId,
      openingCash: body.openingCash,
    })
    if (!result.ok) {
      return reply.status(409).send({ error: result.error })
    }
    return reply.status(201).send({ sessionId: result.value.sessionId })
  }

  // ── POST /cash-sessions/:id/close ─────────────────────────────────────
  async closeCashSession(req: FastifyRequest, reply: FastifyReply) {
    const { id } = req.params as { id: string }
    const body   = CloseSessionSchema.parse(req.body)
    const result = await this.closeSession.execute({
      tenantId:    req.ctx.tenantId,
      sessionId:   id,
      closingCash: body.closingCash,
    })
    if (!result.ok) {
      const status = result.error.code === 'NOT_FOUND' ? 404 : 400
      return reply.status(status).send({ error: result.error })
    }
    return reply.status(204).send()
  }

  // ── GET /cash-sessions/current?terminalId=CAJA-01 ─────────────────────
  async getCashSession(req: FastifyRequest, reply: FastifyReply) {
    const qs      = CurrentSessionSchema.parse(req.query)
    const session = await this.getCurrentSession.execute(req.ctx.tenantId, qs.terminalId)
    if (!session) {
      return reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'No hay sesión abierta para esa terminal' } })
    }
    return reply.send(session)
  }

  // ── POST /sales ───────────────────────────────────────────────────────
  async create(req: FastifyRequest, reply: FastifyReply) {
    const body   = CreateSaleSchema.parse(req.body)
    const result = await this.createSale.execute({
      tenantId:      req.ctx.tenantId,
      userId:        req.ctx.userId,
      cashSessionId: body.cashSessionId,
      items:         body.items,
      payments:      body.payments,
      notes:         body.notes,
    })
    if (!result.ok) {
      const statusMap: Record<string, number> = {
        SESSION_NOT_OPEN:    400,
        NOT_FOUND:           404,
        PRODUCT_NOT_FOUND:   404,
        PRODUCT_INACTIVE:    400,
        INSUFFICIENT_PAYMENT: 422,
        VALIDATION_ERROR:    400,
      }
      const status = statusMap[result.error.code] ?? 500
      return reply.status(status).send({ error: result.error })
    }
    return reply.status(201).send({ saleId: result.value.saleId })
  }

  // ── GET /sales ────────────────────────────────────────────────────────
  async list(req: FastifyRequest, reply: FastifyReply) {
    const qs = ListSalesSchema.parse(req.query)
    const { items, total } = await this.listSales.execute({
      tenantId:      req.ctx.tenantId,
      cashSessionId: qs.cashSessionId,
      page:          qs.page,
      limit:         qs.limit,
    })
    return reply.send({ items, total, page: qs.page, limit: qs.limit })
  }

  // ── GET /sales/:id ────────────────────────────────────────────────────
  async getOne(req: FastifyRequest, reply: FastifyReply) {
    const { id } = req.params as { id: string }
    const sale   = await this.getSale.execute(id, req.ctx.tenantId)
    if (!sale) {
      return reply.status(404).send({ error: { code: 'SALE_NOT_FOUND', message: 'Venta no encontrada' } })
    }
    return reply.send(sale)
  }

  // ── POST /sales/:id/void ──────────────────────────────────────────────
  async void(req: FastifyRequest, reply: FastifyReply) {
    const { id } = req.params as { id: string }
    const result = await this.voidSale.execute({
      tenantId: req.ctx.tenantId,
      saleId:   id,
      userId:   req.ctx.userId,
    })
    if (!result.ok) {
      const status = result.error.code === 'SALE_NOT_FOUND' ? 404 : 400
      return reply.status(status).send({ error: result.error })
    }
    return reply.status(204).send()
  }
}
