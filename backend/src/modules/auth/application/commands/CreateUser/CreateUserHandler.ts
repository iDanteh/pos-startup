import bcrypt                  from 'bcrypt'
import { randomUUID          } from 'crypto'
import { Pool                } from 'pg'
import { Result, ok, err     } from '../../../../../shared/domain/Result'
import { AppError            } from '../../../../../shared/domain/Result'
import { Email               } from '../../../domain/value-objects/Email'
import { CreateUserCommand   } from './CreateUserCommand'

export class CreateUserHandler {
  constructor(
    private pool: Pool,
    private bcryptRounds: number,
  ) {}

  async execute(cmd: CreateUserCommand): Promise<Result<{ userId: string }, AppError>> {

    // 1. Validar email
    let email: Email
    try {
      email = Email.create(cmd.email)
    } catch {
      return err({ code: 'VALIDATION_ERROR', message: 'Email inválido' })
    }

    // 2. Verificar que el rol existe y pertenece al tenant
    const roleCheck = await this.pool.query(
      `SELECT id FROM roles WHERE id = $1 AND tenant_id = $2`,
      [cmd.roleId, cmd.tenantId],
    )
    if (roleCheck.rowCount === 0) {
      return err({ code: 'NOT_FOUND', message: 'Rol no encontrado' })
    }

    // 3. Verificar email único dentro del tenant
    const emailCheck = await this.pool.query(
      `SELECT id FROM users WHERE email = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
      [email.value, cmd.tenantId],
    )
    if ((emailCheck.rowCount ?? 0) > 0) {
      return err({ code: 'CONFLICT', message: 'Ya existe un usuario con ese email en este negocio' })
    }

    // 4. Hash del password
    let passwordHash: string
    try {
      passwordHash = await bcrypt.hash(cmd.password, this.bcryptRounds)
    } catch {
      return err({ code: 'INTERNAL_ERROR', message: 'Error al procesar la contraseña' })
    }

    // 5. Insertar usuario
    const userId = randomUUID()
    try {
      await this.pool.query(
        `INSERT INTO users (id, tenant_id, name, email, password_hash, avatar_url, role_id,
                            is_active, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE, NOW(), NOW())`,
        [userId, cmd.tenantId, cmd.name, email.value.toLowerCase(), passwordHash, null, cmd.roleId],
      )
    } catch {
      return err({ code: 'INTERNAL_ERROR', message: 'Error al crear el usuario' })
    }

    return ok({ userId })
  }
}
