import { FastifyInstance } from 'fastify'
import { pool            } from '../../../shared/infrastructure/database/connection'
import { env             } from '../../../config/env'
import { attachContext, requirePermission } from '../../../shared/http/middleware/auth.middleware'
import { UsersController } from './UsersController'

export async function usersRoutes(app: FastifyInstance) {
  const ctrl = new UsersController(pool, env.BCRYPT_ROUNDS)
  app.addHook('preHandler', attachContext)

  app.get(   '/users',     { preHandler: [requirePermission('users:manage')] }, ctrl.listUsers.bind(ctrl))
  app.post(  '/users',     { preHandler: [requirePermission('users:manage')] }, ctrl.createUser.bind(ctrl))
  app.patch( '/users/:id', { preHandler: [requirePermission('users:manage')] }, ctrl.updateUser.bind(ctrl))
  app.delete('/users/:id', { preHandler: [requirePermission('users:manage')] }, ctrl.deleteUser.bind(ctrl))
  app.get(   '/roles',     { preHandler: [requirePermission('users:manage')] }, ctrl.listRoles.bind(ctrl))
}
