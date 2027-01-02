import { FastifyInstance } from 'fastify'
import { pool            } from '../../../shared/infrastructure/database/connection'
import { attachContext, requirePermission } from '../../../shared/http/middleware/auth.middleware'
import { SettingsController } from './SettingsController'

export async function settingsRoutes(app: FastifyInstance) {
  const ctrl = new SettingsController(pool)
  app.addHook('preHandler', attachContext)

  app.get(  '/settings', { preHandler: [requirePermission('config:manage')] }, ctrl.getSettings.bind(ctrl))
  app.patch('/settings', { preHandler: [requirePermission('config:manage')] }, ctrl.patchSettings.bind(ctrl))
}
