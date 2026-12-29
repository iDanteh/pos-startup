import { Pool            } from 'pg'
import { ITenantRepository } from '../../domain/repositories/ITenantRepository'
import { Tenant, BusinessType } from '../../domain/entities/Tenant'

export class TenantRepository implements ITenantRepository {
  constructor(private pool: Pool) {}

  async findById(id: string): Promise<Tenant | null> {
    const { rows } = await this.pool.query(
      `SELECT id, name, slug, business_type, rfc, phone, is_active, created_at
       FROM tenants WHERE id = $1`,
      [id]
    )
    return rows[0] ? this.toEntity(rows[0]) : null
  }

  async findBySlug(slug: string): Promise<Tenant | null> {
    const { rows } = await this.pool.query(
      `SELECT id, name, slug, business_type, rfc, phone, is_active, created_at
       FROM tenants WHERE slug = $1`,
      [slug]
    )
    return rows[0] ? this.toEntity(rows[0]) : null
  }

  async save(tenant: Tenant): Promise<void> {
    await this.pool.query(
      `INSERT INTO tenants (id, name, slug, business_type, rfc, phone, is_active, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
       ON CONFLICT (id) DO UPDATE SET
         name         = EXCLUDED.name,
         is_active    = EXCLUDED.is_active,
         updated_at   = NOW()`,
      [
        tenant.id,
        tenant.name,
        tenant.slug,
        tenant.businessType,
        tenant.rfc   ?? null,
        tenant.phone ?? null,
        tenant.isActive,
        tenant.createdAt,
      ]
    )
  }

  private toEntity(row: Record<string, unknown>): Tenant {
    return Tenant.reconstitute(
      {
        name:         row['name']          as string,
        slug:         row['slug']          as string,
        businessType: row['business_type'] as BusinessType,
        rfc:          row['rfc']           as string | undefined,
        phone:        row['phone']         as string | undefined,
        isActive:     row['is_active']     as boolean,
        createdAt:    row['created_at']    as Date,
      },
      row['id'] as string
    )
  }
}
