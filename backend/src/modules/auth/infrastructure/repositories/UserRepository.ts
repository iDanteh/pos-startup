import { Pool          } from 'pg'
import { IUserRepository } from '../../domain/repositories/IUserRepository'
import { User           } from '../../domain/entities/User'
import { Email          } from '../../domain/value-objects/Email'

export class UserRepository implements IUserRepository {
  constructor(private pool: Pool) {}

  async findById(id: string, tenantId: string): Promise<User | null> {
    const { rows } = await this.pool.query(
      `SELECT u.id, u.tenant_id, u.name, u.email, u.password_hash,
              u.pin_hash, u.role_id, u.is_active, u.created_at,
              COALESCE(
                array_agg(rp.permission) FILTER (WHERE rp.permission IS NOT NULL),
                ARRAY[]::text[]
              ) AS permissions
       FROM users u
       LEFT JOIN role_permissions rp ON rp.role_id = u.role_id
       WHERE u.id = $1 AND u.tenant_id = $2 AND u.deleted_at IS NULL
       GROUP BY u.id`,
      [id, tenantId]
    )
    return rows[0] ? this.toEntity(rows[0]) : null
  }

  async findByEmail(email: string, tenantId: string): Promise<User | null> {
    const { rows } = await this.pool.query(
      `SELECT u.id, u.tenant_id, u.name, u.email, u.password_hash,
              u.pin_hash, u.role_id, u.is_active, u.created_at,
              COALESCE(
                array_agg(rp.permission) FILTER (WHERE rp.permission IS NOT NULL),
                ARRAY[]::text[]
              ) AS permissions
       FROM users u
       LEFT JOIN role_permissions rp ON rp.role_id = u.role_id
       WHERE u.email = $1 AND u.tenant_id = $2 AND u.deleted_at IS NULL
       GROUP BY u.id`,
      [email.toLowerCase(), tenantId]
    )
    return rows[0] ? this.toEntity(rows[0]) : null
  }

  async save(user: User): Promise<void> {
    await this.pool.query(
      `INSERT INTO users (id, tenant_id, name, email, password_hash, pin_hash,
                          role_id, is_active, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())
       ON CONFLICT (id) DO UPDATE SET
         name          = EXCLUDED.name,
         password_hash = EXCLUDED.password_hash,
         pin_hash      = EXCLUDED.pin_hash,
         role_id       = EXCLUDED.role_id,
         is_active     = EXCLUDED.is_active,
         updated_at    = NOW()`,
      [
        user.id, user.tenantId, user.name,
        user.email.value, user.passwordHash,
        user.pinHash ?? null,
        user.roleId, user.isActive, user.createdAt,
      ]
    )
  }

  private toEntity(row: Record<string, unknown>): User {
    return User.reconstitute(
      {
        tenantId:     row['tenant_id']    as string,
        name:         row['name']         as string,
        email:        Email.create(row['email'] as string),
        passwordHash: row['password_hash'] as string,
        pinHash:      row['pin_hash']     as string | undefined,
        roleId:       row['role_id']      as string,
        permissions:  row['permissions']  as string[],
        isActive:     row['is_active']    as boolean,
        createdAt:    row['created_at']   as Date,
      },
      row['id'] as string
    )
  }
}
