import { Pool                                      } from 'pg'
import { ICategoryRepository, CategorySnapshot      } from '../../domain/repositories/IProductRepository'

export class CategoryRepository implements ICategoryRepository {
  constructor(private pool: Pool) {}

  async findAll(tenantId: string): Promise<CategorySnapshot[]> {
    const { rows } = await this.pool.query(
      `SELECT id, tenant_id, parent_id, name, sort_order, is_active
       FROM product_categories
       WHERE tenant_id = $1 AND is_active = TRUE
       ORDER BY sort_order ASC, name ASC`,
      [tenantId]
    )
    return rows.map(row => this.toSnapshot(row))
  }

  async findById(id: string, tenantId: string): Promise<CategorySnapshot | null> {
    const { rows } = await this.pool.query(
      `SELECT id, tenant_id, parent_id, name, sort_order, is_active
       FROM product_categories
       WHERE id = $1 AND tenant_id = $2`,
      [id, tenantId]
    )
    return rows[0] ? this.toSnapshot(rows[0]) : null
  }

  async save(c: CategorySnapshot): Promise<void> {
    await this.pool.query(
      `INSERT INTO product_categories (id, tenant_id, parent_id, name, sort_order, is_active)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (id) DO UPDATE SET
         parent_id  = EXCLUDED.parent_id,
         name       = EXCLUDED.name,
         sort_order = EXCLUDED.sort_order,
         is_active  = EXCLUDED.is_active`,
      [c.id, c.tenantId, c.parentId ?? null, c.name, c.sortOrder, c.isActive]
    )
  }

  private toSnapshot(row: Record<string, unknown>): CategorySnapshot {
    return {
      id:        row['id']        as string,
      tenantId:  row['tenant_id'] as string,
      parentId:  (row['parent_id'] as string | null) ?? null,
      name:      row['name']      as string,
      sortOrder: row['sort_order'] as number,
      isActive:  row['is_active'] as boolean,
    }
  }
}
