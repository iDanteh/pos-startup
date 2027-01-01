import { FastifyInstance } from 'fastify'
import { pool            } from '../../../shared/infrastructure/database/connection'
import { attachContext, requirePermission } from '../../../shared/http/middleware/auth.middleware'
import { InventoryController } from './InventoryController'

export async function inventoryRoutes(app: FastifyInstance) {
  const ctrl = new InventoryController(pool)

  app.addHook('preHandler', attachContext)

  // Lectura — quién puede ver el inventario
  app.get('/inventory',
    { preHandler: [requirePermission('inventory:read')] },
    ctrl.list.bind(ctrl)
  )

  app.get('/inventory/warehouses',
    { preHandler: [requirePermission('inventory:read')] },
    ctrl.listWarehouses.bind(ctrl)
  )

  // Escritura — solo quien puede modificar inventario
  app.post('/inventory/adjust',
    { preHandler: [requirePermission('inventory:write')] },
    ctrl.adjust.bind(ctrl)
  )
}
