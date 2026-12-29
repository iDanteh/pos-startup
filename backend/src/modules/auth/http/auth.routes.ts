import { FastifyInstance } from 'fastify'
import { AuthController  } from './AuthController'

export async function authRoutes(app: FastifyInstance) {
  const ctrl = new AuthController(app)

  // Rutas públicas — no requieren JWT
  app.post('/auth/register', ctrl.register.bind(ctrl))
  app.post('/auth/login',    ctrl.login.bind(ctrl))
}
