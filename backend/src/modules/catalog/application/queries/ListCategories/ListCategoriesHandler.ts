import { Pool               } from 'pg'
import { CategoryResponseDto } from '../../dtos/ProductDtos'

export class ListCategoriesHandler {
  constructor(private pool: Pool) {}

  async execute(tenantId: string): Promise<CategoryResponseDto[]> {
    const { rows } = await this.pool.query(
      `SELECT id, parent_id, name, sort_order
       FROM product_categories
       WHERE tenant_id = $1 AND is_active = TRUE
       ORDER BY sort_order ASC, name ASC`,
      [tenantId]
    )

    return rows.map(r => ({
      id:        r.id,
      parentId:  r.parent_id  ?? null,
      name:      r.name,
      sortOrder: r.sort_order,
    }))
  }
}
