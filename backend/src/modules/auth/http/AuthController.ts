import { FastifyRequest, FastifyReply, FastifyInstance } from 'fastify'
import { pool                       } from '../../../shared/infrastructure/database/connection'
import { UnitOfWork                 } from '../../../shared/infrastructure/database/UnitOfWork'
import { env                        } from '../../../config/env'
import { TenantRepository           } from '../infrastructure/repositories/TenantRepository'
import { UserRepository             } from '../infrastructure/repositories/UserRepository'
import { RegisterTenantHandler      } from '../application/commands/RegisterTenant/RegisterTenantHandler'
import { LoginHandler               } from '../application/commands/Login/LoginHandler'
import { RegisterTenantSchema       } from './schemas/authSchemas'
import { LoginSchema                } from './schemas/authSchemas'

export class AuthController {
  constructor(private app: FastifyInstance) {}

  // POST /api/v1/auth/register
  async register(req: FastifyRequest, reply: FastifyReply) {
    const dto = RegisterTenantSchema.parse(req.body)

    const handler = new RegisterTenantHandler(
      new TenantRepository(pool),
      new UserRepository(pool),
      new UnitOfWork(pool),
      pool,
      env.BCRYPT_ROUNDS,
    )

    const result = await handler.execute(dto)

    if (!result.ok) {
      const status = result.error.code === 'CONFLICT' ? 409 : 400
      return reply.status(status).send({ error: result.error })
    }

    return reply.status(201).send({
      message:  'Negocio registrado exitosamente',
      tenantId: result.value.tenantId,
      userId:   result.value.userId,
    })
  }

  // POST /api/v1/auth/login
  async login(req: FastifyRequest, reply: FastifyReply) {
    const dto = LoginSchema.parse(req.body)

    const handler = new LoginHandler(
      new TenantRepository(pool),
      new UserRepository(pool),
      this.app,
    )

    const result = await handler.execute(dto)

    if (!result.ok) {
      return reply.status(401).send({ error: result.error })
    }

    return reply.send(result.value)
  }
}
