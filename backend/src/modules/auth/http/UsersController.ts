import { FastifyRequest, FastifyReply } from 'fastify'
import { Pool                        } from 'pg'
import { z                           } from 'zod'
import { ListUsersHandler            } from '../application/queries/ListUsers/ListUsersHandler'
import { ListRolesHandler            } from '../application/queries/ListRoles/ListRolesHandler'
import { CreateUserHandler           } from '../application/commands/CreateUser/CreateUserHandler'
import { UpdateUserHandler           } from '../application/commands/UpdateUser/UpdateUserHandler'
import { DeleteUserHandler           } from '../application/commands/DeleteUser/DeleteUserHandler'

const CreateUserSchema = z.object({
  name:     z.string().min(2),
  email:    z.string().email(),
  password: z.string().min(6),
  roleId:   z.string().uuid(),
})

const UpdateUserSchema = z.object({
  name:     z.string().min(2).optional(),
  isActive: z.boolean().optional(),
  roleId:   z.string().uuid().optional(),
})

export class UsersController {
  private listUsersHdl:  ListUsersHandler
  private listRolesHdl:  ListRolesHandler
  private createUserHdl: CreateUserHandler
  private updateUserHdl: UpdateUserHandler
  private deleteUserHdl: DeleteUserHandler

  constructor(private pool: Pool, private bcryptRounds: number) {
    this.listUsersHdl  = new ListUsersHandler(pool)
    this.listRolesHdl  = new ListRolesHandler(pool)
    this.createUserHdl = new CreateUserHandler(pool, bcryptRounds)
    this.updateUserHdl = new UpdateUserHandler(pool)
    this.deleteUserHdl = new DeleteUserHandler(pool)
  }

  // GET /users
  async listUsers(req: FastifyRequest, reply: FastifyReply) {
    const items = await this.listUsersHdl.execute(req.ctx.tenantId)
    return reply.send({ items })
  }

  // GET /roles
  async listRoles(req: FastifyRequest, reply: FastifyReply) {
    const roles = await this.listRolesHdl.execute(req.ctx.tenantId)
    return reply.send(roles)
  }

  // POST /users
  async createUser(req: FastifyRequest, reply: FastifyReply) {
    const dto = CreateUserSchema.parse(req.body)

    const result = await this.createUserHdl.execute({
      tenantId:  req.ctx.tenantId,
      createdBy: req.ctx.userId,
      name:      dto.name,
      email:     dto.email,
      password:  dto.password,
      roleId:    dto.roleId,
    })

    if (!result.ok) {
      const status = result.error.code === 'CONFLICT'          ? 409
                   : result.error.code === 'NOT_FOUND'         ? 404
                   : result.error.code === 'FORBIDDEN'         ? 403
                   : result.error.code === 'VALIDATION_ERROR'  ? 400
                   : 500
      return reply.status(status).send({ error: result.error })
    }

    return reply.status(201).send({ userId: result.value.userId })
  }

  // PATCH /users/:id
  async updateUser(req: FastifyRequest, reply: FastifyReply) {
    const { id } = req.params as { id: string }
    const dto = UpdateUserSchema.parse(req.body)

    const result = await this.updateUserHdl.execute({
      id:       id,
      tenantId: req.ctx.tenantId,
      name:     dto.name,
      isActive: dto.isActive,
      roleId:   dto.roleId,
    })

    if (!result.ok) {
      const status = result.error.code === 'CONFLICT'          ? 409
                   : result.error.code === 'NOT_FOUND'         ? 404
                   : result.error.code === 'FORBIDDEN'         ? 403
                   : result.error.code === 'VALIDATION_ERROR'  ? 400
                   : 500
      return reply.status(status).send({ error: result.error })
    }

    return reply.status(204).send()
  }

  // DELETE /users/:id
  async deleteUser(req: FastifyRequest, reply: FastifyReply) {
    const { id } = req.params as { id: string }
    const result = await this.deleteUserHdl.execute({
      id:          id,
      tenantId:    req.ctx.tenantId,
      requesterId: req.ctx.userId,
    })

    if (!result.ok) {
      const status = result.error.code === 'CONFLICT'          ? 409
                   : result.error.code === 'NOT_FOUND'         ? 404
                   : result.error.code === 'FORBIDDEN'         ? 403
                   : result.error.code === 'VALIDATION_ERROR'  ? 400
                   : 500
      return reply.status(status).send({ error: result.error })
    }

    return reply.status(204).send()
  }
}
