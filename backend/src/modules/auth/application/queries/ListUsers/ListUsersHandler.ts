import { Pool } from 'pg'

export interface UserDTO {
  id: string
  name: string
  email: string
  isActive: boolean
  createdAt: Date
  roleId: string
  roleName: string
  roleIsSystem: boolean
}

export class ListUsersHandler {
  constructor(private pool: Pool) {}

  async execute(tenantId: string): Promise<UserDTO[]> {
    const result = await this.pool.query<UserDTO>(
      `SELECT u.id, u.name, u.email, u.is_active AS "isActive",
              u.created_at AS "createdAt",
              r.id AS "roleId", r.name AS "roleName", r.is_system AS "roleIsSystem"
       FROM users u
       JOIN roles r ON r.id = u.role_id
       WHERE u.tenant_id = $1 AND u.deleted_at IS NULL
       ORDER BY r.is_system DESC, u.created_at ASC`,
      [tenantId],
    )
    return result.rows
  }
}
