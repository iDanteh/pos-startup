import { FastifyInstance } from 'fastify'
import { pool            } from '../../../shared/infrastructure/database/connection'
import { attachContext, requirePermission } from '../../../shared/http/middleware/auth.middleware'
import { SalesController } from './SalesController'

export async function salesRoutes(app: FastifyInstance) {
  const ctrl = new SalesController(pool)

  app.addHook('preHandler', attachContext)

  // ── Sesiones de caja ─────────────────────────────────────────────────
  app.post('/cash-sessions',
    { preHandler: [requirePermission('sales:create')] },
    ctrl.openCashSession.bind(ctrl)
  )
  app.post('/cash-sessions/:id/close',
    { preHandler: [requirePermission('sales:create')] },
    ctrl.closeCashSession.bind(ctrl)
  )
  app.get('/cash-sessions/current',
    { preHandler: [requirePermission('sales:create')] },
    ctrl.getCashSession.bind(ctrl)
  )

  // ── Ventas ───────────────────────────────────────────────────────────
  app.post('/sales',
    { preHandler: [requirePermission('sales:create')] },
    ctrl.create.bind(ctrl)
  )
  app.get('/sales',
    { preHandler: [requirePermission('sales:create')] },
    ctrl.list.bind(ctrl)
  )
  app.get('/sales/:id',
    { preHandler: [requirePermission('sales:create')] },
    ctrl.getOne.bind(ctrl)
  )
  app.post('/sales/:id/void',
    { preHandler: [requirePermission('sales:refund')] },
    ctrl.void.bind(ctrl)
  )
}
