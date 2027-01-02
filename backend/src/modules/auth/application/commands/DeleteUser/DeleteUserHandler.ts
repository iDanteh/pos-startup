import { Pool              } from 'pg'
import { Result, ok, err  } from '../../../../../shared/domain/Result'
import { AppError         } from '../../../../../shared/domain/Result'
import { DeleteUserCommand } from './DeleteUserCommand'

export class DeleteUserHandler {
  constructor(private pool: Pool) {}

  async execute(cmd: DeleteUserCommand): Promise<Result<undefined, AppError>> {

    // 1. No se puede eliminar a sí mismo
    if (cmd.id === cmd.requesterId) {
      return err({ code: 'FORBIDDEN', message: 'No puedes eliminarte a ti mismo' })
    }

    // 2. Verificar existencia y si es system role
    const userCheck = await this.pool.query(
      `SELECT u.id, r.is_system
       FROM users u
       JOIN roles r ON r.id = u.role_id
       WHERE u.id = $1 AND u.tenant_id = $2 AND u.deleted_at IS NULL`,
      [cmd.id, cmd.tenantId],
    )

    if (userCheck.rowCount === 0) {
      return err({ code: 'NOT_FOUND', message: 'Usuario no encontrado' })
    }

    if (userCheck.rows[0].is_system === true) {
      return err({ code: 'FORBIDDEN', message: 'No se puede eliminar al owner' })
    }

    // 3. Soft delete
    try {
      await this.pool.query(
        `UPDATE users SET deleted_at = NOW(), is_active = FALSE, updated_at = NOW()
         WHERE id = $1 AND tenant_id = $2`,
        [cmd.id, cmd.tenantId],
      )
    } catch {
      return err({ code: 'INTERNAL_ERROR', message: 'Error al eliminar el usuario' })
    }

    return ok(undefined)
  }
}
