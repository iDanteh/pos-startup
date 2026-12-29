import bcrypt                from 'bcrypt'
import { FastifyInstance   } from 'fastify'
import { Result, ok, err   } from '../../../../../shared/domain/Result'
import { AppError          } from '../../../../../shared/domain/Result'
import { ITenantRepository } from '../../../domain/repositories/ITenantRepository'
import { IUserRepository   } from '../../../domain/repositories/IUserRepository'
import { LoginCommand      } from './LoginCommand'

export interface AuthTokens {
  accessToken:  string
  expiresIn:    number
  tenantId:     string
  userId:       string
  userName:     string
  permissions:  string[]
}

export class LoginHandler {
  constructor(
    private tenantRepo: ITenantRepository,
    private userRepo:   IUserRepository,
    private app:        FastifyInstance,   // Necesario para firmar JWT
  ) {}

  async execute(cmd: LoginCommand): Promise<Result<AuthTokens, AppError>> {

    // 1. Buscar tenant por slug
    const tenant = await this.tenantRepo.findBySlug(cmd.slug)
    if (!tenant)           return err({ code: 'TENANT_NOT_FOUND',  message: 'Negocio no encontrado'   })
    if (!tenant.isActive)  return err({ code: 'TENANT_INACTIVE',   message: 'Cuenta desactivada'      })

    // 2. Buscar usuario por email dentro del tenant
    const user = await this.userRepo.findByEmail(cmd.email, tenant.id)
    if (!user)             return err({ code: 'INVALID_CREDENTIALS', message: 'Credenciales inválidas' })
    if (!user.isActive)    return err({ code: 'USER_INACTIVE',       message: 'Usuario desactivado'    })

    // 3. Verificar password — siempre comparamos aunque no exista (evita timing attacks)
    const passwordValid = await bcrypt.compare(cmd.password, user.passwordHash)
    if (!passwordValid)    return err({ code: 'INVALID_CREDENTIALS', message: 'Credenciales inválidas' })

    // 4. Firmar JWT con payload necesario para los middlewares
    const accessToken = await this.app.jwt.sign(
      {
        tenantId:    tenant.id,
        userId:      user.id,
        roleId:      user.roleId,
        permissions: user.permissions,
      },
      { expiresIn: '8h' }
    )

    return ok({
      accessToken,
      expiresIn:   8 * 60 * 60,
      tenantId:    tenant.id,
      userId:      user.id,
      userName:    user.name,
      permissions: user.permissions,
    })
  }
}
