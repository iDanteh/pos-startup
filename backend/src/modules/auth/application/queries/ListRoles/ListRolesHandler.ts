import { Pool } from 'pg'

export interface RoleDTO {
  id: string
  name: string
  isSystem: boolean
  permissions: string[]
}

export class ListRolesHandler {
  constructor(private pool: Pool) {}

  async execute(tenantId: string): Promise<RoleDTO[]> {
    const result = await this.pool.query<RoleDTO>(
      `SELECT r.id, r.name, r.is_system AS "isSystem",
              COALESCE(array_agg(rp.permission) FILTER (WHERE rp.permission IS NOT NULL), ARRAY[]::text[]) AS permissions
       FROM roles r
       LEFT JOIN role_permissions rp ON rp.role_id = r.id
       WHERE r.tenant_id = $1
       GROUP BY r.id
       ORDER BY r.is_system DESC, r.name`,
      [tenantId],
    )
    return result.rows
  }
}
