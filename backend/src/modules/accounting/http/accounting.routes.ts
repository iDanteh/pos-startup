import { FastifyInstance } from 'fastify'
import { pool } from '../../../shared/infrastructure/database/connection'
import { AccountingController } from './AccountingController'

export async function accountingRoutes(app: FastifyInstance) {
  const ctrl = new AccountingController(pool)

  // Todos los endpoints requieren JWT válido y permiso accounting:view
  app.addHook('preHandler', async (req, reply) => {
    try {
      await req.jwtVerify()
    } catch {
      return reply.status(401).send({ error: { code: 'UNAUTHORIZED', message: 'Token inválido' } })
    }

    const user = req.user as { permissions?: string[] }
    if (!user.permissions?.includes('accounting:view')) {
      return reply.status(403).send({ error: { code: 'FORBIDDEN', message: 'Sin permiso accounting:view' } })
    }
  })

  app.get('/accounting/summary', ctrl.getSummary.bind(ctrl))
  app.get('/accounting/journal', ctrl.getJournal.bind(ctrl))
  app.get('/accounting/accounts', ctrl.getAccounts.bind(ctrl))
}
