import { FastifyInstance } from 'fastify'
import { pool            } from '../../../shared/infrastructure/database/connection'
import { attachContext, requirePermission } from '../../../shared/http/middleware/auth.middleware'
import { RestaurantController } from './RestaurantController'

export async function restaurantRoutes(app: FastifyInstance) {
  const ctrl = new RestaurantController(pool)

  app.addHook('preHandler', attachContext)

  // ── Zonas ─────────────────────────────────────────────────────────────
  app.get('/zones',
    { preHandler: [requirePermission('restaurant:read')] },
    ctrl.getZones.bind(ctrl)
  )

  // ── Mesas ─────────────────────────────────────────────────────────────
  app.get('/tables',
    { preHandler: [requirePermission('restaurant:read')] },
    ctrl.getTables.bind(ctrl)
  )

  // ── Órdenes ───────────────────────────────────────────────────────────
  app.post('/orders',
    { preHandler: [requirePermission('restaurant:create')] },
    ctrl.openOrder.bind(ctrl)
  )
  app.post('/orders/:id/comandas',
    { preHandler: [requirePermission('restaurant:create')] },
    ctrl.addComanda.bind(ctrl)
  )
  app.get('/orders/:id/bill',
    { preHandler: [requirePermission('restaurant:read')] },
    ctrl.getBill.bind(ctrl)
  )
  app.post('/orders/:id/close',
    { preHandler: [requirePermission('restaurant:create')] },
    ctrl.closeOrderHandler.bind(ctrl)
  )

  // ── Comandas (KDS) ────────────────────────────────────────────────────
  app.patch('/comandas/:id/status',
    { preHandler: [requirePermission('restaurant:kitchen')] },
    ctrl.updateComandaStatusHandler.bind(ctrl)
  )

  // ── KDS Snapshot (REST) ───────────────────────────────────────────────────
  // Debe registrarse ANTES del SSE /kds para que Fastify no lo confunda con
  // el stream. Devuelve todas las comandas activas en un solo JSON response.
  app.get('/kds/active',
    { preHandler: [requirePermission('restaurant:kitchen')] },
    ctrl.getActiveKds.bind(ctrl)
  )

  // ── KDS Stream (SSE) — sin requirePermission para facilitar pantallas dedicadas
  // En producción proteger con token de query-param o cookie httpOnly
  app.get('/kds',
    { preHandler: [requirePermission('restaurant:kitchen')] },
    ctrl.kdsStream.bind(ctrl)
  )
}
