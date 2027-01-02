import { Pool              } from 'pg'
import { Result, ok, err  } from '../../../../../shared/domain/Result'
import { AppError         } from '../../../../../shared/domain/Result'
import { UpdateUserCommand } from './UpdateUserCommand'

export class UpdateUserHandler {
  constructor(private pool: Pool) {}

  async execute(cmd: UpdateUserCommand): Promise<Result<undefined, AppError>> {

    // 1. Verificar que el usuario existe
    const userCheck = await this.pool.query(
      `SELECT id FROM users WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
      [cmd.id, cmd.tenantId],
    )
    if (userCheck.rowCount === 0) {
      return err({ code: 'NOT_FOUND', message: 'Usuario no encontrado' })
    }

    // 2. Proteger al owner: no se puede desactivar
    if (cmd.isActive === false) {
      const ownerCheck = await this.pool.query(
        `SELECT r.is_system FROM roles r
         JOIN users u ON u.role_id = r.id
         WHERE u.id = $1 AND u.tenant_id = $2`,
        [cmd.id, cmd.tenantId],
      )
      if (ownerCheck.rows[0]?.is_system === true) {
        return err({ code: 'FORBIDDEN', message: 'No se puede desactivar al owner' })
      }
    }

    // 3. Construir UPDATE dinámico
    const params: unknown[] = []
    const setClauses: string[] = []

    if (cmd.name !== undefined) {
      params.push(cmd.name)
      setClauses.push(`name = $${params.length}`)
    }
    if (cmd.isActive !== undefined) {
      params.push(cmd.isActive)
      setClauses.push(`is_active = $${params.length}`)
    }
    if (cmd.roleId !== undefined) {
      params.push(cmd.roleId)
      setClauses.push(`role_id = $${params.length}`)
    }

    // Nada que actualizar
    if (setClauses.length === 0) {
      return ok(undefined)
    }

    setClauses.push(`updated_at = NOW()`)

    params.push(cmd.id)
    params.push(cmd.tenantId)

    try {
      await this.pool.query(
        `UPDATE users SET ${setClauses.join(', ')}
         WHERE id = $${params.length - 1} AND tenant_id = $${params.length} AND deleted_at IS NULL`,
        params,
      )
    } catch {
      return err({ code: 'INTERNAL_ERROR', message: 'Error al actualizar el usuario' })
    }

    return ok(undefined)
  }
}
